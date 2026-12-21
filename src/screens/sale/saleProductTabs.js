const TRUE_VALUES = [true, 1, '1', 'true'];

const getCategory = product => product.category || product.sub_category?.category || product.subCategory?.category;

const getCategoryName = product => {
    const name = getCategory(product)?.name || product.category_name;
    return typeof name === 'string' && name.trim() ? name.trim() : 'Autres produits';
};

const getCategoryKey = product => {
    const categoryId = getCategory(product)?.id
        ?? product.category_id
        ?? product.sub_category?.category_id
        ?? product.subCategory?.category_id;

    return categoryId == null
        ? `name-${getCategoryName(product).toLocaleLowerCase('fr')}`
        : `id-${categoryId}`;
};

const isConfigurableProduct = product => {
    const value = product?.configurable;
    return value == null ? TRUE_VALUES.includes(product?.borne_active) : TRUE_VALUES.includes(value);
};

const compareNames = (left, right) => String(left || '').localeCompare(String(right || ''), 'fr', {
    sensitivity: 'base',
    numeric: true,
});

const buildSaleProductTabs = products => {
    const configurableTabs = [];
    const categoryGroups = new Map();

    products.forEach(product => {
        if (isConfigurableProduct(product)) {
            configurableTabs.push({ key: `product-${product.id}`, label: product.name, products: [product], kind: 'product' });
            return;
        }

        const key = getCategoryKey(product);
        if (!categoryGroups.has(key)) categoryGroups.set(key, { label: getCategoryName(product), products: [] });
        categoryGroups.get(key).products.push(product);
    });

    const categoryTabs = Array.from(categoryGroups.entries()).map(([key, group]) => ({
        key: `category-${key}`,
        label: group.label,
        products: group.products.sort((a, b) => compareNames(a.name, b.name)),
        kind: 'category',
    }));

    return [...configurableTabs, ...categoryTabs].sort((a, b) => compareNames(a.label, b.label));
};

module.exports = { buildSaleProductTabs };
