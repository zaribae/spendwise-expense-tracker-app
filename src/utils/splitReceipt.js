export function calculateItemizedSplit({ items = [], tax = 0, service = 0, discount = 0 }) {
    const map = new Map();
    let unassignedCount = 0;

    items.forEach((item) => {
        const assignees = Array.isArray(item.assignedTo)
            ? item.assignedTo.map((n) => String(n).trim()).filter(Boolean)
            : [];
        const price = Math.max(0, Number(item.price || 0));

        if (assignees.length === 0) {
            unassignedCount += 1;
            return;
        }

        const share = price / assignees.length;
        const label = assignees.length > 1 ? `${item.name} (1/${assignees.length})` : item.name;

        assignees.forEach((person) => {
            if (!map.has(person)) {
                map.set(person, { name: person, raw: 0, items: [] });
            }
            const entry = map.get(person);
            entry.raw += share;
            if (label) entry.items.push(label);
        });
    });

    const entries = Array.from(map.values());
    const subtotal = entries.reduce((sum, e) => sum + e.raw, 0);
    const netExtra = Number(tax || 0) + Number(service || 0) - Number(discount || 0);

    const breakdown = entries.map((e) => {
        const extra = subtotal > 0 ? (e.raw / subtotal) * netExtra : 0;
        return {
            name: e.name,
            raw: Math.round(e.raw),
            total: Math.max(0, Math.round(e.raw + extra)),
            items: e.items,
        };
    });

    return {
        breakdown,
        subtotal: Math.round(subtotal),
        grandTotal: Math.max(0, Math.round(subtotal + netExtra)),
        unassignedCount,
    };
}
