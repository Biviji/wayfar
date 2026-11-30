/**
 * A live demo on free hosting (NEXT_PUBLIC_DEMO=1, with DEMO_MODE on the API): no email and no
 * virus scanner, so the site says so and offers a ready-made account. Read at build time.
 */
export const IS_DEMO = process.env.NEXT_PUBLIC_DEMO === "1";
