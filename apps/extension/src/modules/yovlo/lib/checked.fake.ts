import { storage } from "./storage";

/** For tests: the background's check for what was just turned on is done. */
export const checkDone = async () =>
  storage.setCheckedFor(await storage.getAsked());
