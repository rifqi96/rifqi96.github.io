import { useSupabaseClient } from "@/composables/useSupabaseClient";
import type {
  ContentDraft,
  ContentType,
  ContentVersion,
} from "@/types/Content";

const TABLES: Record<ContentType, string> = {
  blog_post: "blog_posts",
  project: "projects",
  work_experience: "work_experiences",
};

const UNIQUE_VIOLATION = "23505";

/** The draft was changed or removed since it was loaded, e.g. in another tab */
export class DraftConflictError extends Error {
  constructor() {
    super("The draft was changed somewhere else");
    this.name = "DraftConflictError";
  }
}

/**
 * Drafts, publishing and history of posts, projects and work experience. The
 * tables are readable by superadmins only; see docs/SUPABASE.md.
 */
export const draftService = {
  async getDraft(type: ContentType, id: string) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("content_drafts")
      .select("entity_id, data, revision, updated_at")
      .eq("entity_type", type)
      .eq("entity_id", id)
      .maybeSingle();
    if (error) throw error;
    return data as ContentDraft | null;
  },

  /** Every draft of a type by item id, for the lists */
  async getDrafts<Data>(type: ContentType) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("content_drafts")
      .select("entity_id, data, revision, updated_at")
      .eq("entity_type", type);
    if (error) throw error;
    return new Map(
      (data as ContentDraft<Data>[]).map((draft) => [draft.entity_id, draft]),
    );
  },

  /**
   * Save over the draft with this revision (null: there is none yet) and
   * return the new revision. Throws DraftConflictError when it's outdated.
   */
  async saveDraft(
    type: ContentType,
    id: string,
    data: object,
    revision: number | null,
  ) {
    const supabase = useSupabaseClient();
    const next = (revision ?? 0) + 1;
    if (revision === null) {
      const { error } = await supabase
        .from("content_drafts")
        .insert({ entity_type: type, entity_id: id, data, revision: next });
      if (error?.code === UNIQUE_VIOLATION) throw new DraftConflictError();
      if (error) throw error;
      return next;
    }

    const { data: saved, error } = await supabase
      .from("content_drafts")
      .update({ data, revision: next })
      .eq("entity_type", type)
      .eq("entity_id", id)
      .eq("revision", revision)
      .select("revision");
    if (error) throw error;
    if (!saved?.length) throw new DraftConflictError();
    return next;
  },

  async deleteDraft(type: ContentType, id: string, revision: number) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("content_drafts")
      .delete()
      .eq("entity_type", type)
      .eq("entity_id", id)
      .eq("revision", revision)
      .select("revision");
    if (error) throw error;
    if (!data?.length) throw new DraftConflictError();
  },

  /** Put `data` on the site, keep a version of it and drop the draft */
  async publish(type: ContentType, id: string, data: object) {
    const supabase = useSupabaseClient();
    const { error } = await supabase.rpc("publish_content", {
      p_type: type,
      p_id: id,
      p_data: data,
    });
    if (error) throw error;
  },

  /** Take an item off the site; its text stays in the console */
  async unpublish(type: ContentType, id: string) {
    const supabase = useSupabaseClient();
    const { error } = await supabase
      .from(TABLES[type])
      .update({ is_published: false })
      .eq("id", id);
    if (error) throw error;
  },

  /** Delete an item with its draft, history and files */
  async deleteItem(type: ContentType, id: string) {
    const supabase = useSupabaseClient();
    const { error } = await supabase.from(TABLES[type]).delete().eq("id", id);
    if (error) throw error;
  },

  /** Published versions, newest first */
  async getVersions(type: ContentType, id: string) {
    const supabase = useSupabaseClient();
    const { data, error } = await supabase
      .from("content_versions")
      .select("id, data, created_at")
      .eq("entity_type", type)
      .eq("entity_id", id)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return data as ContentVersion[];
  },
};
