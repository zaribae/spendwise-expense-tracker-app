import { calculateItemizedSplit } from './splitReceipt';

describe('calculateItemizedSplit', () => {
    test('distributes tax proportionally across assigned items', () => {
        const result = calculateItemizedSplit({
            items: [
                { name: 'Ramen', price: 50000, assignedTo: ['Budi'] },
                { name: 'Gyoza', price: 30000, assignedTo: ['Andi'] },
                { name: 'Kopi', price: 20000, assignedTo: ['Saya'] },
            ],
            tax: 10000,
            service: 0,
            discount: 0,
        });

        expect(result.subtotal).toBe(100000);
        expect(result.grandTotal).toBe(110000);
        expect(result.unassignedCount).toBe(0);
        expect(result.breakdown.find((b) => b.name === 'Budi')).toEqual({
            name: 'Budi',
            raw: 50000,
            total: 55000,
            items: ['Ramen'],
        });
        expect(result.breakdown.find((b) => b.name === 'Andi').total).toBe(33000);
        expect(result.breakdown.find((b) => b.name === 'Saya').total).toBe(22000);
    });

    test('splits shared item evenly among multiple assignees', () => {
        const result = calculateItemizedSplit({
            items: [
                { name: 'Pizza', price: 90000, assignedTo: ['Saya', 'Budi', 'Andi'] },
            ],
            tax: 0,
            service: 0,
            discount: 0,
        });

        expect(result.breakdown).toHaveLength(3);
        result.breakdown.forEach((b) => {
            expect(b.raw).toBe(30000);
            expect(b.total).toBe(30000);
            expect(b.items).toEqual(['Pizza (1/3)']);
        });
    });

    test('applies discount proportionally and tracks unassigned items', () => {
        const result = calculateItemizedSplit({
            items: [
                { name: 'Steak', price: 80000, assignedTo: ['Budi'] },
                { name: 'Salad', price: 20000, assignedTo: ['Saya'] },
                { name: 'Air Mineral', price: 10000, assignedTo: [] },
            ],
            tax: 0,
            service: 0,
            discount: 20000,
        });

        expect(result.unassignedCount).toBe(1);
        expect(result.subtotal).toBe(100000);
        expect(result.grandTotal).toBe(80000);
        expect(result.breakdown.find((b) => b.name === 'Budi').total).toBe(64000);
        expect(result.breakdown.find((b) => b.name === 'Saya').total).toBe(16000);
    });
});
