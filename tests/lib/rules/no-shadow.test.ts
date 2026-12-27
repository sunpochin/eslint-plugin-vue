/**
 * See LICENSE file in root directory for full license.
 */
import { RuleTester } from '../../eslint-compat'
import rule from '../../../lib/rules/no-shadow'
import vueEslintParser from 'vue-eslint-parser'

const tester = new RuleTester({
  languageOptions: {
    parser: vueEslintParser,
    ecmaVersion: 2022,
    sourceType: 'module'
  }
})

tester.run('no-shadow', rule, {
  valid: [
    // Issue #1800: `<script>` function local does not shadow `<script setup>` function.
    {
      filename: 'test.vue',
      code: `
      <script>
        export function useModal() {
          const close = () => {}
          return { close }
        }
      </script>

      <script setup>
        function close() {}
      </script>

      <template>
        <Modal @close="close" />
      </template>
      `
    },
    // `<script setup>` before `<script>` with const, let, var, function, class, destructuring, and defineProps.
    {
      filename: 'test.vue',
      code: `
      <script setup>
        const count = 1
        let status = 'idle'
        var legacy = true
        function close() {}
        class Helper {}
        const { title } = defineProps({ title: String })
      </script>

      <script>
        export function useComponent() {
          const count = 2
          const status = 'active'
          const legacy = false
          const close = () => {}
          const Helper = class {}
          const title = 'Title'
          return { count, status, legacy, close, Helper, title }
        }
      </script>
      `
    },
    // `{ hoist: 'all' }` with `<script>` before `<script setup>` and `const` in `<script setup>`.
    {
      filename: 'test.vue',
      code: `
      <script>
        export function useModal() {
          const close = () => {}
          return { close }
        }
      </script>

      <script setup>
        const close = () => {}
      </script>
      `,
      options: [{ hoist: 'all' }]
    },
    // Function parameters, arrow function parameters, catch parameters, and block scopes in `<script>`.
    {
      filename: 'test.vue',
      code: `
      <script setup>
        const value = 1
        const err = new Error('setup')
      </script>

      <script>
        export function compute(value) {
          return value * 2
        }
        export const double = (value) => value * 2
        export function handle(fn) {
          try {
            return fn()
          } catch (err) {
            return err
          }
        }
        {
          const value = 0
          void value
        }
      </script>
      `
    },
    // TypeScript: `<script lang="ts">` and `<script setup lang="ts">`.
    {
      filename: 'test.vue',
      code: `
      <script lang="ts">
        export function useModal() {
          const close = () => {}
          type Config = { open: boolean }
          interface State { active: boolean }
          const Mode = { Open: 1 }
          return { close, Mode }
        }
      </script>

      <script setup lang="ts">
        function close() {}
        type Config = { id: string }
        interface State { loading: boolean }
        enum Mode { Closed }
      </script>
      `,
      languageOptions: {
        parser: vueEslintParser,
        parserOptions: {
          parser: require.resolve('@typescript-eslint/parser')
        }
      }
    },
    // Core options forwarded: `allow` and `ignoreOnInitialization`.
    {
      filename: 'test.vue',
      code: `
      <script setup>
        const close = 1
        function inner() {
          const close = 2
          return close
        }
      </script>
      `,
      options: [{ allow: ['close'] }]
    },
    {
      filename: 'test.vue',
      code: `
      <script setup>
        const x = ((x) => x)(1)
      </script>
      `,
      options: [{ ignoreOnInitialization: true }]
    },
    // Duplicate top-level binding in `<script setup>` (first) and `<script>` (after function) with default `hoist: 'functions'`.
    {
      filename: 'test.vue',
      code: `
      <script setup>
        const foo = 1
      </script>

      <script>
        export function bar() {
          const foo = 2
          return foo
        }
        const foo = 3
      </script>
      `
    },
    // Single `<script>`, single `<script setup>`, `<template>`-only SFC, and plain `.js` file.
    {
      filename: 'test.vue',
      code: `
      <script>
        const a = 1
        export default {
          methods: {
            run(b) {
              return a + b
            }
          }
        }
      </script>
      `
    },
    {
      filename: 'test.vue',
      code: `
      <script setup>
        const a = 1
        function run(b) {
          return a + b
        }
      </script>
      `
    },
    {
      filename: 'test.vue',
      code: `
      <template>
        <div>Hello</div>
      </template>
      `
    },
    {
      filename: 'test.js',
      code: `
      const a = 1
      function run(b) {
        return a + b
      }
      `
    }
  ],
  invalid: [
    // Real shadowing inside `<script>` when `<script setup>` is also present.
    {
      filename: 'test.vue',
      code: `
      <script>
        const foo = 1
        export function bar() {
          const foo = 2
          return foo
        }
      </script>

      <script setup>
        const baz = 3
      </script>
      `,
      errors: [
        {
          message:
            "'foo' is already declared in the upper scope on line 3 column 15.",
          line: 5,
          column: 17,
          endLine: 5,
          endColumn: 20
        }
      ]
    },
    // Real shadowing inside `<script setup>` when `<script>` is also present.
    {
      filename: 'test.vue',
      code: `
      <script>
        export default {
          name: 'MyComponent'
        }
      </script>

      <script setup>
        const props = defineProps(['msg'])
        function foo() {
          const props = 3
          return props
        }
      </script>
      `,
      errors: [
        {
          message:
            "'props' is already declared in the upper scope on line 9 column 15.",
          line: 11,
          column: 17,
          endLine: 11,
          endColumn: 22
        }
      ]
    },
    // `<script setup>` function shadowing top-level declaration in `<script>`.
    {
      filename: 'test.vue',
      code: `
      <script>
        const foo = 1
      </script>

      <script setup>
        function bar() {
          const foo = 2
          return foo
        }
      </script>
      `,
      errors: [
        {
          message:
            "'foo' is already declared in the upper scope on line 3 column 15.",
          line: 8,
          column: 17,
          endLine: 8,
          endColumn: 20
        }
      ]
    },
    // `<script>` function shadowing hoisted named, default, and namespace imports in `<script setup>`.
    {
      filename: 'test.vue',
      code: `
      <script setup>
        import { named } from './mod'
        import DefaultMod from './default'
        import * as NsMod from './ns'
      </script>

      <script>
        export function bar() {
          const named = 1
          const DefaultMod = 2
          const NsMod = 3
          return { named, DefaultMod, NsMod }
        }
      </script>
      `,
      errors: [
        {
          message:
            "'named' is already declared in the upper scope on line 3 column 18.",
          line: 10,
          column: 17,
          endLine: 10,
          endColumn: 22
        },
        {
          message:
            "'DefaultMod' is already declared in the upper scope on line 4 column 16.",
          line: 11,
          column: 17,
          endLine: 11,
          endColumn: 27
        },
        {
          message:
            "'NsMod' is already declared in the upper scope on line 5 column 21.",
          line: 12,
          column: 17,
          endLine: 12,
          endColumn: 22
        }
      ]
    },
    // `<script>` before `<script setup>` shadowing an import in `<script setup>` with `{ hoist: 'all' }`.
    {
      filename: 'test.vue',
      code: `
      <script>
        export function bar() {
          const ref = 1
          return ref
        }
      </script>

      <script setup>
        import { ref } from 'vue'
      </script>
      `,
      options: [{ hoist: 'all' }],
      errors: [
        {
          message:
            "'ref' is already declared in the upper scope on line 10 column 18.",
          line: 4,
          column: 17,
          endLine: 4,
          endColumn: 20
        }
      ]
    },
    // Nested shadowing inside `<script>` even when `<script setup>` also declares the same name.
    {
      filename: 'test.vue',
      code: `
      <script setup>
        const foo = 1
      </script>

      <script>
        export function bar(foo) {
          return (foo) => foo
        }
      </script>
      `,
      errors: [
        {
          message:
            "'foo' is already declared in the upper scope on line 7 column 29.",
          line: 8,
          column: 19,
          endLine: 8,
          endColumn: 22
        }
      ]
    },
    // Duplicate top-level binding in `<script setup>` (first) and `<script>` (second) shadowed in `<script>` reports `<script>`'s declaration.
    {
      filename: 'test.vue',
      code: `
      <script setup>
        const foo = 1
      </script>

      <script>
        const foo = 2
        export function bar() {
          const foo = 3
          return foo
        }
      </script>
      `,
      errors: [
        {
          message:
            "'foo' is already declared in the upper scope on line 7 column 15.",
          line: 9,
          column: 17,
          endLine: 9,
          endColumn: 20
        }
      ]
    },
    // Duplicate top-level binding in `<script setup>` (first) and hoisted function in `<script>` (after function) reports `<script>`'s function.
    {
      filename: 'test.vue',
      code: `
      <script setup>
        const foo = 1
      </script>

      <script>
        export function bar() {
          const foo = 2
          return foo
        }
        function foo() {}
      </script>
      `,
      errors: [
        {
          message:
            "'foo' is already declared in the upper scope on line 11 column 18.",
          line: 8,
          column: 17,
          endLine: 8,
          endColumn: 20
        }
      ]
    },
    // `{ builtinGlobals: true }` reports global shadowing in both `<script setup>` and `<script>`.
    {
      filename: 'test.vue',
      code: `
      <script setup>
        function Object() {}
      </script>

      <script>
        export function bar() {
          const Object = 1
          return Object
        }
      </script>
      `,
      options: [{ builtinGlobals: true }],
      errors: [
        {
          message: "'Object' is already a global variable.",
          line: 3,
          column: 18,
          endLine: 3,
          endColumn: 24
        },
        {
          message: "'Object' is already a global variable.",
          line: 8,
          column: 17,
          endLine: 8,
          endColumn: 23
        }
      ]
    },
    // `{ builtinGlobals: true }` normal global shadowing.
    {
      filename: 'test.vue',
      code: `
      <script setup>
        const Array = 1
      </script>
      `,
      options: [{ builtinGlobals: true }],
      errors: [
        {
          message: "'Array' is already a global variable.",
          line: 3,
          column: 15,
          endLine: 3,
          endColumn: 20
        }
      ]
    },
    // Shadowing in single `<script>`, single `<script setup>`, and plain `.js` file.
    {
      filename: 'test.vue',
      code: `
      <script>
        const a = 1
        export function run() {
          const a = 2
          return a
        }
      </script>
      `,
      errors: [
        {
          message:
            "'a' is already declared in the upper scope on line 3 column 15.",
          line: 5,
          column: 17,
          endLine: 5,
          endColumn: 18
        }
      ]
    },
    {
      filename: 'test.vue',
      code: `
      <script setup>
        const a = 1
        function run() {
          const a = 2
          return a
        }
      </script>
      `,
      errors: [
        {
          message:
            "'a' is already declared in the upper scope on line 3 column 15.",
          line: 5,
          column: 17,
          endLine: 5,
          endColumn: 18
        }
      ]
    },
    {
      filename: 'test.js',
      code: `
      const a = 1
      function run() {
        const a = 2
        return a
      }
      `,
      errors: [
        {
          message:
            "'a' is already declared in the upper scope on line 2 column 13.",
          line: 4,
          column: 15,
          endLine: 4,
          endColumn: 16
        }
      ]
    },
    // TypeScript: real shadowing in `<script lang="ts">` of runtime import in `<script setup lang="ts">`.
    {
      filename: 'test.vue',
      code: `
      <script setup lang="ts">
        import { ref } from 'vue'
      </script>

      <script lang="ts">
        export function bar() {
          const ref = 1
          return ref
        }
      </script>
      `,
      languageOptions: {
        parser: vueEslintParser,
        parserOptions: {
          parser: require.resolve('@typescript-eslint/parser')
        }
      },
      errors: [
        {
          message:
            "'ref' is already declared in the upper scope on line 3 column 18.",
          line: 8,
          column: 17,
          endLine: 8,
          endColumn: 20
        }
      ]
    }
  ]
})
