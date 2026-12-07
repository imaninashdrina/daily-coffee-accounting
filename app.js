// 1. Konfigurasi Supabase Client
const SUPABASE_URL = "https://rrynkagsswtvznoetzyi.supabase.co";
const SUPABASE_KEY = "sb_publishable_W0EE3XiiYGIdWTpEdp_UIg_4G_TG2Af";
const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// 2. Element Selectors
const buyMaterialSelect = document.getElementById('buy-material-id');
const usageMaterialSelect = document.getElementById('usage-material-id');
const stockTableBody = document.querySelector('#stock-table tbody');
const journalTableBody = document.querySelector('#journal-table tbody');

// 3. Init Load Data
document.addEventListener('DOMContentLoaded', () => {
    initMobileNavigation();
    const pageId = document.body.getAttribute('page-id');

    if (pageId === 'dashboard') loadDashboardMetrics();
    else if (pageId === 'pembelian') loadMaterialDropdown('buy');
    else if (pageId === 'penjualan') loadMaterialDropdown('usage'); // Halaman penjualan sekarang jadi pemakaian
    else if (pageId === 'persediaan') loadStockTable();
    else if (pageId === 'jurnal') loadJournalTable();
});

function initMobileNavigation() {
    const menuBtn = document.getElementById('mobile-menu-btn');
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    if (menuBtn && sidebar && overlay) {
        menuBtn.addEventListener('click', () => { sidebar.classList.toggle('mobile-open'); overlay.classList.toggle('active'); });
        overlay.addEventListener('click', () => { sidebar.classList.remove('mobile-open'); overlay.classList.remove('active'); });
    }
}

// 4. Load Dashboard
async function loadDashboardMetrics() {
    const statMaterials = document.getElementById('stat-total-materials');
    const statAsset = document.getElementById('stat-total-asset');
    const statPurchases = document.getElementById('stat-total-purchases');
    const statHpp = document.getElementById('stat-total-hpp');
    const summarySales = document.getElementById('summary-sales');
    const summaryHpp = document.getElementById('summary-hpp');
    const summaryGross = document.getElementById('summary-gross');
    const lowStockTable = document.querySelector('#low-stock-table tbody');
    const recentMutationsTable = document.querySelector('#recent-mutations-table tbody');

    // Fetch data
    const { data: materials } = await supabaseClient.from('raw_materials').select('*');
    const { data: sales } = await supabaseClient.from('sales').select('*, products(name)').order('created_at', { ascending: false });
    const { data: ledger } = await supabaseClient.from('inventory_ledger').select('*, raw_materials(name, unit)').order('date', { ascending: false }).limit(5);

    // 1. Hitung Total Aset & Stok Menipis
    let totalAsset = 0;
    if (materials) {
        materials.forEach(m => totalAsset += ((m.stock_qty || 0) * (m.unit_cost || 0)));
        if (statMaterials) statMaterials.textContent = `${materials.length} Jenis`;
        if (statAsset) statAsset.textContent = `Rp ${totalAsset.toLocaleString('id-ID')}`;

        if (lowStockTable) {
            const lowMaterials = materials.filter(m => m.stock_qty <= 500);
            lowStockTable.innerHTML = lowMaterials.length > 0 
                ? lowMaterials.map(m => `<tr><td>${m.name}</td><td><strong>${Number(m.stock_qty).toLocaleString('id-ID')} ${m.unit}</strong></td><td><span class="badge-danger">Stok Rendah</span></td></tr>`).join('')
                : `<tr><td colspan="3" style="text-align:center;"><span class="badge-success">Semua Stok Aman</span></td></tr>`;
        }
    }

    // 2. Hitung Laba Rugi (Pendapatan - HPP)
    let totalPenjualan = 0;
    let totalHPP = 0;
    if (sales) {
        sales.forEach(s => { totalPenjualan += (s.total_price || 0); totalHPP += (s.total_hpp || 0); });
        const grossProfit = totalPenjualan - totalHPP;
        if (summarySales) summarySales.textContent = `Rp ${totalPenjualan.toLocaleString('id-ID')}`;
        if (summaryHpp) summaryHpp.textContent = `- Rp ${totalHPP.toLocaleString('id-ID')}`;
        if (summaryGross) summaryGross.textContent = `Rp ${grossProfit.toLocaleString('id-ID')}`;
        
        // Asumsi statPurchases dan statHpp diambil dari total sales
        if (statPurchases) statPurchases.textContent = `Rp ${totalPenjualan.toLocaleString('id-ID')}`; // Ganti dgn query pembelian jika ada tabel purchases
        if (statHpp) statHpp.textContent = `Rp ${totalHPP.toLocaleString('id-ID')}`;
    }

    // 3. Tampilkan Mutasi Persediaan Terakhir
    if (recentMutationsTable && ledger) {
        recentMutationsTable.innerHTML = ledger.length > 0 
            ? ledger.map(l => `
                <tr>
                    <td>${new Date(l.date).toLocaleString('id-ID', { hour: '2-digit', minute: '2-digit' })}</td>
                    <td>${l.raw_materials.name}</td>
                    <td style="color:green;">${l.qty_in > 0 ? '+' + l.qty_in : '-'}</td>
                    <td style="color:red;">${l.qty_out > 0 ? '-' + l.qty_out : '-'}</td>
                    <td><strong>${l.balance_qty} ${l.raw_materials.unit}</strong></td>
                </tr>
            `).join('')
            : `<tr><td colspan="5" style="text-align:center;">Belum ada mutasi</td></tr>`;
    }
}

// 5. Load Dropdown Bahan Baku (Untuk Pembelian & Pemakaian)
async function loadMaterialDropdown(type) {
    const selectElement = type === 'buy' ? buyMaterialSelect : usageMaterialSelect;
    if (!selectElement) return;
    
    const { data: materials } = await supabaseClient.from('raw_materials').select('*');
    if (materials && materials.length > 0) {
        selectElement.innerHTML = materials.map(m => `<option value="${m.id}">${m.name} (${m.unit})</option>`).join('');
    } else {
        selectElement.innerHTML = `<option value="">-- Data Kosong --</option>`;
    }
}

// 6. Load Kartu Persediaan
async function loadStockTable() {
    if (!stockTableBody) return;
    const { data: materials } = await supabaseClient.from('raw_materials').select('*').order('code');
    
    if (materials && materials.length > 0) {
        stockTableBody.innerHTML = materials.map(m => {
            const totalValue = (m.stock_qty || 0) * (m.unit_cost || 0);
            return `
                <tr>
                    <td>${m.code}</td>
                    <td>${m.name}</td>
                    <td><strong>${Number(m.stock_qty).toLocaleString('id-ID')}</strong></td>
                    <td>${m.unit}</td>
                    <td>Rp${Number(m.unit_cost).toLocaleString('id-ID')}</td>
                    <td>Rp${totalValue.toLocaleString('id-ID')}</td>
                </tr>
            `;
        }).join('');
    } else {
        stockTableBody.innerHTML = `<tr><td colspan="6" style="text-align:center;">Belum ada data</td></tr>`;
    }
}

// 7. Load Jurnal Umum
async function loadJournalTable() {
    if (!journalTableBody) return;
    // Mengambil data dari tabel journal_entries
    const { data: journals } = await supabaseClient.from('journal_entries').select('*').order('entry_date', { ascending: false });
    
    if (journals && journals.length > 0) {
        journalTableBody.innerHTML = journals.map(j => {
            const tgl = new Date(j.entry_date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
            
            // Format standar akuntansi: Debit di atas, Kredit menjorok ke bawah
            return `
                <tr style="border-bottom: 1px solid #eee;">
                    <td style="vertical-align: top; padding-top: 10px;">${tgl}</td>
                    <td style="padding-top: 10px;">
                        <div>${j.description}</div>
                        <div style="margin-top: 5px;"><strong>${j.account_debit}</strong></div>
                        <div style="padding-left: 30px; color: #555;">${j.account_credit}</div>
                    </td>
                    <td style="text-align: right; vertical-align: top; padding-top: 10px;">
                        Rp ${Number(j.amount).toLocaleString('id-ID')}
                    </td>
                    <td style="text-align: right; vertical-align: top; padding-top: 10px;">
                        Rp ${Number(j.amount).toLocaleString('id-ID')}
                    </td>
                </tr>
            `;
        }).join('');
    } else {
        journalTableBody.innerHTML = `<tr><td colspan="4" style="text-align:center;">Belum ada jurnal</td></tr>`;
    }
}

// 8. Handler Pembelian (Termasuk Insert ke Inventory Ledger)
const buyForm = document.getElementById('buy-material-form');
if (buyForm) {
    buyForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const materialId = buyMaterialSelect.value;
        const qtyPurchased = parseFloat(document.getElementById('buy-qty').value);
        const totalCost = parseFloat(document.getElementById('buy-cost').value);

        const { data: material } = await supabaseClient.from('raw_materials').select('*').eq('id', materialId).single();

        const currentTotalValue = (material.stock_qty || 0) * (material.unit_cost || 0);
        const newStockQty = (material.stock_qty || 0) + qtyPurchased;
        const newUnitCost = (currentTotalValue + totalCost) / newStockQty;

        // Update Master Stok
        await supabaseClient.from('raw_materials').update({ stock_qty: newStockQty, unit_cost: newUnitCost }).eq('id', materialId);

        // Catat ke Kartu Stok (Inventory Ledger)
        await supabaseClient.from('inventory_ledger').insert([{
            material_id: materialId,
            reference_type: 'Pembelian',
            qty_in: qtyPurchased,
            qty_out: 0,
            balance_qty: newStockQty,
            unit_cost: newUnitCost,
            total_value: qtyPurchased * newUnitCost
        }]);

        // Jurnal Umum
        await supabaseClient.from('journal_entries').insert([{
            description: `Pembelian Bahan Baku: ${material.name} (${qtyPurchased} ${material.unit})`,
            account_debit: 'Persediaan Bahan Baku',
            account_credit: 'Kas',
            amount: totalCost
        }]);

        alert('Pembelian berhasil dicatat!');
        window.location.href = 'persediaan.html';
    });
}

// 9. Handler Pemakaian Bahan (Menggantikan Penjualan)
const usageForm = document.getElementById('usage-material-form');
if (usageForm) {
    usageForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const materialId = usageMaterialSelect.value;
        const qtyUsed = parseFloat(document.getElementById('usage-qty').value);

        const { data: material } = await supabaseClient.from('raw_materials').select('*').eq('id', materialId).single();

        if (material.stock_qty < qtyUsed) {
            alert(`Stok tidak mencukupi! Sisa: ${material.stock_qty} ${material.unit}`);
            return;
        }

        const newStockQty = material.stock_qty - qtyUsed;
        const totalHppValue = qtyUsed * material.unit_cost;

        // Update Master Stok
        await supabaseClient.from('raw_materials').update({ stock_qty: newStockQty }).eq('id', materialId);

        // Catat ke Kartu Stok (Inventory Ledger)
        await supabaseClient.from('inventory_ledger').insert([{
            material_id: materialId,
            reference_type: 'Pemakaian',
            qty_in: 0,
            qty_out: qtyUsed,
            balance_qty: newStockQty,
            unit_cost: material.unit_cost,
            total_value: totalHppValue
        }]);

        // Jurnal Umum: Beban HPP (Debit), Persediaan (Kredit)
        await supabaseClient.from('journal_entries').insert([{
            description: `Pemakaian Bahan: ${material.name} (${qtyUsed} ${material.unit})`,
            account_debit: 'Beban HPP',
            account_credit: 'Persediaan Bahan Baku',
            amount: totalHppValue
        }]);

        alert(`Pemakaian ${material.name} berhasil dicatat!`);
        window.location.href = 'jurnal.html';
    });
}
