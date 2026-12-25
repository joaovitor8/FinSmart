// O Node roda TypeScript direto, mas não conhece o alias "@/" do tsconfig.
import { registerHooks } from "node:module";

const root = new URL("../", import.meta.url);

registerHooks({
  resolve: (specifier, context, next) =>
    next(
      specifier.startsWith("@/") ? new URL(`${specifier.slice(2)}.ts`, root).href : specifier,
      context,
    ),
});
