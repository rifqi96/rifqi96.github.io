import type { ChangeLabel } from "@/domains/console/utils/contentChanges";
import type { PublishCheck } from "@/domains/console/utils/publishChecks";
import type { ContentRow, ContentStatus, ContentType } from "@/types/Content";
import type { Media } from "@/types/Media";

/** Why an item can't be published, in words for the person publishing */
export class PublishError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PublishError";
  }
}

/**
 * What differs between posts, projects and work experience for the editor.
 * `Data` are the columns a draft holds, `Form` what the fields edit.
 */
export interface ContentAdapter<
  Row extends ContentRow,
  Data extends object,
  Form extends object,
> {
  type: ContentType;
  /** The published row, with the files it refers to */
  load: (id: string) => Promise<{ row: Row; media: Media[] }>;
  /** Add the unpublished row a new item's draft belongs to; returns its id */
  create: () => Promise<string>;
  toForm: (data?: Partial<Row> | null) => Form;
  toData: (form: Form) => Data;
  getStatus: (row: Row) => ContentStatus;
  check: (data: Data) => PublishCheck[];
  changeLabels: Record<keyof Data & string, ChangeLabel>;
  /** Columns an older version doesn't bring back */
  keepOnRestore: (keyof Data & string)[];
  /** Last checks and changes before publishing; throws PublishError */
  prepare?: (data: Data, id: string) => Promise<Data>;
}
