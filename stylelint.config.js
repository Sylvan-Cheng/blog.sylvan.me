/** @type {import('stylelint').Config} */
export default {
  extends: ["stylelint-config-standard"],
  rules: {
    "color-no-hex": true,
    "color-named": "never",
    "function-disallowed-list": ["rgb", "rgba", "hsl", "hsla"],
    "no-descending-specificity": null,
    "selector-class-pattern": null,
    "keyframes-name-pattern": null,
    "custom-property-pattern": null,
    "import-notation": null,
    "media-feature-range-notation": null,
    "max-nesting-depth": 3,
    "declaration-no-important": true,
    "selector-pseudo-class-no-unknown": [
      true,
      {
        ignorePseudoClasses: ["global"],
      },
    ],
  },
  overrides: [
    {
      files: ["src/**/*.astro"],
      customSyntax: "postcss-html",
    },
    {
      files: ["src/styles/reset.css"],
      rules: {
        "declaration-no-important": null,
      },
    },
  ],
  ignoreFiles: ["dist/**", "node_modules/**", "public/**", "src/generated/**"],
};
