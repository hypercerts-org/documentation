import { Tag, nodes } from '@markdoc/markdoc';

/**
 * Markdoc table node that wraps each table in a scroll container, so a wide
 * table scrolls inside the page column instead of pushing the page sideways,
 * while ordinary tables still span the full column.
 */
const table = {
  ...nodes.table,
  transform(node, config) {
    const tableTag = new Tag('table', node.transformAttributes(config), node.transformChildren(config));
    return new Tag('div', { class: 'table-scroll' }, [tableTag]);
  },
};

export default table;
