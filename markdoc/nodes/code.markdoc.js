import { Tag, nodes } from '@markdoc/markdoc';

/**
 * Markdoc inline code node that adds line-break opportunities (<wbr>) after
 * "/" and "#" in long identifiers such as NSIDs, refs and URLs. They wrap at
 * those natural points instead of breaking mid-word or forcing a table to
 * scroll; the text, and what gets copied, is unchanged.
 */
const code = {
  ...nodes.code,
  transform(node, config) {
    const attributes = node.transformAttributes(config);
    const content = node.attributes.content;
    if (typeof content !== 'string' || content.length < 16 || !/[/#]/.test(content)) {
      return new Tag('code', attributes, [content]);
    }
    // Break after a run of "/" or "#", so "wss://host" breaks after "//", not between them.
    const parts = content.split(/(?<=[/#])(?![/#])/);
    const children = parts.flatMap((part, i) => (i < parts.length - 1 ? [part, new Tag('wbr')] : [part]));
    return new Tag('code', attributes, children);
  },
};

export default code;
