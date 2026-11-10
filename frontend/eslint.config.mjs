import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

/**
 * Layer rule (docs/ARCHITECTURE.md): app → widgets → features → shared.
 * Imports only flow left to right; features are imported only through their index.ts.
 */
const layerZones = [
  {
    target: "./src/shared",
    from: ["./src/features", "./src/widgets", "./src/app"],
    message: "shared/ knows nothing about features, widgets or routes.",
  },
  {
    target: "./src/features",
    from: ["./src/widgets", "./src/app"],
    message: "features/ may only import shared/.",
  },
  { target: "./src/widgets", from: ["./src/app"], message: "widgets/ may not import routes." },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  prettier,
  {
    rules: {
      "import/no-restricted-paths": ["error", { zones: layerZones }],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/features/*/*"],
              message: "Import a feature only through its index.ts (@/features/<name>).",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "coverage/**",
    "src/widgets/prototype/screens/**",
  ]),
]);

export default eslintConfig;
