---
pageClass: rule-details
sidebarDepth: 0
title: vue/no-shadow
description: disallow variable declarations from shadowing variables declared in the outer scope in `.vue` files
---

# vue/no-shadow

> disallow variable declarations from shadowing variables declared in the outer scope in `.vue` files

- :exclamation: <badge text="This rule has not been released yet." vertical="middle" type="error"> _**This rule has not been released yet.**_ </badge>

## :book: Rule Details

This rule extends the core [no-shadow] rule to `.vue` files and avoids false positives when a component uses both `<script>` and `<script setup>` blocks.

In a `.vue` file with both `<script>` and `<script setup>`, [vue-eslint-parser](https://github.com/vuejs/vue-eslint-parser) places the top-level bindings of both blocks in the same module scope. Because non-import top-level declarations in `<script setup>` are compiled inside `setup()`, they are not in the outer scope of `<script>`. The core [no-shadow] rule is unaware of this separation and falsely reports declarations inside `<script>` functions as shadowing `<script setup>` bindings.

This rule ignores those cross-block false positives while still reporting real shadowing:

- Shadowing within `<script>` or within `<script setup>`
- Declarations inside `<script setup>` that shadow top-level declarations in `<script>`
- Declarations inside `<script>` that shadow hoisted `import` declarations in `<script setup>`

<eslint-code-block :rules="{'vue/no-shadow': ['error']}">

```vue
<script>
/* ✓ GOOD */
export function useModal() {
  const close = () => {}
  return { close }
}

/* ✗ BAD */
const shared = 1
export function useShared() {
  const shared = 2
  return shared
}
</script>

<script setup>
import { ref } from 'vue'

function close() {}

/* ✗ BAD */
const count = ref(0)
function reset() {
  const count = 1
  return count
}
</script>
```

</eslint-code-block>

## :wrench: Options

This rule supports all options of the core [no-shadow] rule (`builtinGlobals`, `hoist`, `allow`, `ignoreOnInitialization`, `ignoreTypeValueShadow`, and `ignoreFunctionTypeParameterNameValueShadow`).

Make sure to disable the core `no-shadow` rule in your configuration when enabling `vue/no-shadow`:

```json
{
  "rules": {
    "no-shadow": "off",
    "vue/no-shadow": "error"
  }
}
```

## :couple: Related Rules

- [vue/no-props-shadow](./no-props-shadow.md)
- [vue/no-template-shadow](./no-template-shadow.md)

## :books: Further Reading

- [no-shadow]

[no-shadow]: https://eslint.org/docs/latest/rules/no-shadow

## :mag: Implementation

- [Rule source](https://github.com/vuejs/eslint-plugin-vue/blob/master/lib/rules/no-shadow.ts)
- [Test source](https://github.com/vuejs/eslint-plugin-vue/blob/master/tests/lib/rules/no-shadow.test.ts)

<sup>Taken with ❤️ [from ESLint core](https://eslint.org/docs/latest/rules/no-shadow)</sup>
