/**
 * Tester (beta) builds are loaded unpacked, so without a `key` Chrome and Edge
 * pick an ID per folder and the server can't trust it. This public key fixes
 * the ID. Store builds never carry it: the stores assign their own ID.
 */
export const BETA_EXTENSION_ID = "jcipdmeieaplhibkgalhhiionckhhmel";

const BETA_PUBLIC_KEY =
  "MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEApgNh7/V1c18dpiCC/Zy6wuV8oZKBa/VYdRx1RKFSzVcZxTt9fkT3C25/mUpgo75y3wjQyIPnuOH9/XKbgK/uFRUO9viaoKCZdk0bVQ9coDePGrVrR3fA2jRDmOuLtQhfvywwPbe/k8dISXrrAwzMrU78PlJg+mfSATwhH1ACq2vMTOfgyq0dz9PK4jAjofHcn8OJfcJIeSKzoiy/PE3h7ez1Vd/7se7+RuNk++q3cwnXuq0RvpGMD5okepW0jlE0Lh+J3yMrGuJOdKgnfj4INDAL770itiKe+QUH5yJ+iKGvkGi9Ia6ncJ83drC/da3d0zyVPMqs7v51T04mgOzAsQIDAQAB";

/** Off unless asked (`pnpm build:beta`), so a store build can't get the key. */
export const isBetaBuild = (flag: string | undefined) => flag === "1";

/** The manifest fields a build adds on top of the store manifest. */
export const betaManifest = (flag: string | undefined) =>
  isBetaBuild(flag) ? { key: BETA_PUBLIC_KEY } : {};
