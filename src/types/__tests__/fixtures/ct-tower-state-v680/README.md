# CT 6.8.0-pre.1 `_tower-state.md` project prefix fixtures (PLAN-074 / T1073)

CT 6.8.0 adds the `inbox_features` value `prefix` and the optional top-level `id_prefix` (`^[A-Z]{2,4}$`):
readers show `<id_prefix>-<id>` (`XX-U-48`) only when both are there; the ids themselves stay short.
All three files are CT's own examples, copied byte for byte from
`BMad-Control-Tower-v6.8.0-pre.1/skills/control-tower/scripts/tests/fixtures/frontmatter/good/` (`cmp` identical):

| File | SHA-256 | What it shows |
|---|---|---|
| `tower-state-v680-prefix.md` | `2bd6ba85ecb7d8361b3bd36282f74d3c8f6a2859be4a657f2f9a15cb48d59a2f` | `prefix` + `id_prefix: "XX"` → `XX-U-48`, `XX-U-49` (multi), `XX-A-3`; `menu_open.ids` stays `["U-48", "U-49"]` |
| `tower-state-v680-no-prefix.md` | `87da2992f4eebfa7c2ad938562e0e37d09aad884b88d08b1228fc50c5710ed14` | the same content without `id_prefix` (the flag is there) → shown short |
| `tower-state-v680-prefix-ignored.md` | `9bde67034ee09b8b8cbdfaae9120a45282f051e2b87360d2277f07634fbe9b6b` | `id_prefix: "XX"` without the `prefix` flag → ignored, shown short |

Read by `src/lib/__tests__/tower-inbox-prefix-t1073.test.ts` and `src/components/__tests__/inbox-prefix-t1073.test.tsx`.
Do not edit these files: replace them with a new copy from CT when CT changes them. The text is made up
(`XX` is a placeholder prefix, no real project data).
