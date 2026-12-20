const SECRET_KEY =
  /(^|_)(secret|password|passwd|token|credentials?|api_?key|private_?key)(_|$)/i;

/** Whether an option's value should stay hidden until asked for */
export const isSecretOption = (key: string): boolean => SECRET_KEY.test(key);
