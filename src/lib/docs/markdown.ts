import type { Root } from 'mdast'
import { visit } from 'unist-util-visit'

export function remarkDocsComponents() {
  return (tree: Root) => {
    visit(tree, (node: any) => {
      if (node.type !== 'containerDirective') return

      const attributes = node.attributes ?? {}

      if (['info', 'warning', 'danger', 'success'].includes(node.name)) {
        node.data = {
          hName: 'aside',
          hProperties: {
            className: ['doc-callout', `doc-callout-${node.name}`],
            role: 'note',
          },
        }
        return
      }

      if (node.name === 'tabs') {
        node.data = { hName: 'div', hProperties: { className: ['doc-tabs'] } }
        return
      }

      if (node.name === 'tab') {
        node.data = {
          hName: 'section',
          hProperties: {
            className: ['doc-tab-panel'],
            dataTitle: attributes.title ?? 'Example',
          },
        }
        return
      }

      if (node.name === 'details') {
        node.children.unshift({
          type: 'paragraph',
          data: { hName: 'summary' },
          children: [{ type: 'text', value: attributes.title ?? 'Details' }],
        })
        node.data = {
          hName: 'details',
          hProperties: { className: ['doc-details'] },
        }
        return
      }

      if (node.name === 'cards') {
        node.data = { hName: 'div', hProperties: { className: ['doc-cards'] } }
        return
      }

      if (node.name === 'api-request') {
        node.data = {
          hName: 'div',
          hProperties: {
            className: ['doc-api-request'],
            dataMethod: attributes.method ?? 'GET',
            dataPath: attributes.path ?? '/',
          },
        }
        return
      }

      if (node.name === 'card') {
        if (attributes.title) {
          node.children.unshift({
            type: 'paragraph',
            data: { hName: 'strong' },
            children: [{ type: 'text', value: attributes.title }],
          })
        }
        node.data = {
          hName: attributes.href ? 'a' : 'div',
          hProperties: {
            className: ['doc-card'],
            ...(attributes.href ? { href: attributes.href } : {}),
          },
        }
      }
    })
  }
}