import { getUserName } from "../../lib/utils";
import { DatabaseHooks } from "../types";

export const create = {
  before: async (user) => {
    return {
      data: {
        ...user,
        name: getUserName(user),
      },
    };
  },
} satisfies NonNullable<DatabaseHooks["user"]>["create"];
