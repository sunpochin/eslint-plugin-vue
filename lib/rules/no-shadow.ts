/**
 * See LICENSE file in root directory for full license.
 */
import type { Scope } from 'eslint'
import utils from '../utils/index.ts'

const coreRule = utils.getCoreRule('no-shadow')!

const TYPES_HOISTED_NODES = new Set([
  'TSInterfaceDeclaration',
  'TSTypeAliasDeclaration'
])

/**
 * Checks whether the given range is inside the given element.
 */
function isInsideElement(range: Range, element: VElement): boolean {
  return element.range[0] <= range[0] && range[1] <= element.range[1]
}

/**
 * Checks whether an inner declaration is in the temporal dead zone of an outer definition,
 * mirroring ESLint core `no-shadow`'s `hoist` option handling.
 */
function isInTdz(
  innerRange: Range,
  outerDef: Scope.Definition,
  hoist: string
): boolean {
  const outerRange = outerDef.name.range
  if (!outerRange || innerRange[1] >= outerRange[0]) {
    return false
  }

  if (hoist === 'types') {
    return !TYPES_HOISTED_NODES.has(outerDef.node.type)
  }

  if (hoist === 'functions-and-types') {
    return (
      outerDef.node.type !== 'FunctionDeclaration' &&
      !TYPES_HOISTED_NODES.has(outerDef.node.type)
    )
  }

  return hoist !== 'functions' || outerDef.node.type !== 'FunctionDeclaration'
}

export default {
  meta: {
    type: 'suggestion',
    docs: {
      description:
        'disallow variable declarations from shadowing variables declared in the outer scope in `.vue` files',
      categories: undefined,
      url: 'https://eslint.vuejs.org/rules/no-shadow.html',
      extensionSource: {
        url: 'https://eslint.org/docs/latest/rules/no-shadow',
        name: 'ESLint core'
      }
    },
    schema: coreRule.meta.schema,
    messages: coreRule.meta.messages,
    ...('defaultOptions' in coreRule.meta && coreRule.meta.defaultOptions
      ? { defaultOptions: coreRule.meta.defaultOptions }
      : {})
  },
  create(context: RuleContext): RuleListener {
    const sourceCode = context.sourceCode
    const df = sourceCode.parserServices.getDocumentFragment?.()
    if (!df) {
      return coreRule.create(context)
    }

    const scripts = df.children.filter(
      (child): child is VElement =>
        utils.isVElement(child) && child.name === 'script'
    )
    const scriptSetup = scripts.find((s) => utils.hasAttribute(s, 'setup'))
    const normalScript = scripts.find((s) => !utils.hasAttribute(s, 'setup'))

    if (!scriptSetup || !normalScript) {
      return coreRule.create(context)
    }

    // Use Object.create rather than Proxy because ESLint freezes `context`,
    // which triggers a TypeError on Proxy traps for non-configurable own properties.
    const wrappedContext: RuleContext = Object.create(context, {
      report: {
        value(descriptor: Rule.ReportDescriptor) {
          if (
            !('messageId' in descriptor) ||
            descriptor.messageId !== 'noShadow' ||
            !('node' in descriptor) ||
            !descriptor.node?.range ||
            !isInsideElement(descriptor.node.range, normalScript) ||
            descriptor.data?.name == null ||
            descriptor.data?.shadowedLine == null ||
            descriptor.data?.shadowedColumn == null
          ) {
            context.report(descriptor)
            return
          }

          const shadowedIndex = sourceCode.getIndexFromLoc({
            line: Number(descriptor.data.shadowedLine),
            column: Number(descriptor.data.shadowedColumn) - 1
          })

          // Only filter reports whose shadowed outer binding lives inside `<script setup>`.
          if (
            shadowedIndex < scriptSetup.range[0] ||
            shadowedIndex > scriptSetup.range[1]
          ) {
            context.report(descriptor)
            return
          }

          const globalScope = sourceCode.scopeManager?.globalScope
          const moduleScope =
            globalScope?.childScopes.find((scope) => scope.type === 'module') ||
            globalScope
          const varName = String(descriptor.data.name)
          const shadowedVar = moduleScope?.set.get(varName)
          if (!shadowedVar) {
            context.report(descriptor)
            return
          }

          // Vue compiles non-import `<script setup>` top-level bindings into `setup()`,
          // so only `<script>` bindings and hoisted `<script setup>` imports are visible to `<script>`.
          const visibleDefs = shadowedVar.defs.filter(
            (def) =>
              !isInsideElement(def.name.range, scriptSetup) ||
              def.type === 'ImportBinding'
          )

          if (visibleDefs.length > 0) {
            if (
              visibleDefs.some(
                (def) =>
                  def.name.range[0] <= shadowedIndex &&
                  shadowedIndex <= def.name.range[1]
              )
            ) {
              context.report(descriptor)
              return
            }

            const firstVisibleDef = visibleDefs[0]
            const hoist = context.options[0]?.hoist ?? 'functions'
            if (
              hoist !== 'all' &&
              isInTdz(descriptor.node.range, firstVisibleDef, hoist)
            ) {
              return
            }

            context.report({
              ...descriptor,
              data: {
                ...descriptor.data,
                shadowedLine: firstVisibleDef.name.loc.start.line,
                shadowedColumn: firstVisibleDef.name.loc.start.column + 1
              }
            })
            return
          }

          // If `builtinGlobals` is enabled, a `<script setup>` binding in the shared
          // module scope may have hidden a global variable from ESLint core `no-shadow`.
          if (context.options[0]?.builtinGlobals !== true) {
            return
          }
          const globalVar = globalScope?.set.get(varName)
          if (globalVar && 'writeable' in globalVar) {
            context.report({
              node: descriptor.node,
              messageId: 'noShadowGlobal',
              data: { name: varName }
            })
          }
        }
      }
    })

    return coreRule.create(wrappedContext)
  }
}
