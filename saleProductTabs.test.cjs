const test = require('node:test');
const assert = require('node:assert/strict');
const { buildSaleProductTabs } = require('./src/screens/sale/saleProductTabs');

test('keeps configurable products in separate alphabetical tabs', () => {
    const tabs = buildSaleProductTabs([
        { id: 1, name: 'Gasoil', borne_active: true, category_id: 4 },
        { id: 2, name: 'Essence', configurable: 1, category_id: 4 },
    ]);

    assert.deepEqual(tabs.map(tab => tab.label), ['Essence', 'Gasoil']);
    assert.deepEqual(tabs.map(tab => tab.products.length), [1, 1]);
    assert.ok(tabs.every(tab => tab.kind === 'product'));
});

test('groups non-configurable products by category and sorts products within it', () => {
    const tabs = buildSaleProductTabs([
        { id: 2, name: 'Lavage Petit', borne_active: false, category: { id: 8, name: 'Lavage' } },
        { id: 1, name: 'Lavage Grand', configurable: false, category: { id: 8, name: 'Lavage' } },
        { id: 3, name: 'Gasoil', borne_active: true, category: { id: 8, name: 'Lavage' } },
    ]);

    assert.equal(tabs.length, 2);
    const lavage = tabs.find(tab => tab.kind === 'category');
    assert.equal(lavage.label, 'Lavage');
    assert.deepEqual(lavage.products.map(product => product.name), ['Lavage Grand', 'Lavage Petit']);
    assert.equal(tabs.find(tab => tab.kind === 'product').label, 'Gasoil');
});

test('does not combine distinct categories sharing a name when IDs exist', () => {
    const tabs = buildSaleProductTabs([
        { id: 1, name: 'Produit A', borne_active: false, category: { id: 10, name: 'Lavage' } },
        { id: 2, name: 'Produit B', borne_active: false, category: { id: 11, name: 'Lavage' } },
    ]);

    assert.equal(tabs.length, 2);
    assert.notEqual(tabs[0].key, tabs[1].key);
});

test('puts products missing category data in the fallback category', () => {
    const tabs = buildSaleProductTabs([
        { id: 1, name: 'Produit A', borne_active: false },
        { id: 2, name: 'Produit B', borne_active: false },
    ]);

    assert.equal(tabs.length, 1);
    assert.equal(tabs[0].label, 'Autres produits');
    assert.equal(tabs[0].products.length, 2);
});
