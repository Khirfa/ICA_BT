// ==========================================
// KONEKSI DATABASE (APPS SCRIPT)
// ==========================================
const API_URL = "https://script.google.com/macros/s/AKfycbxNBoQ1HceaY_X7yxE0aoe5izjk7FeOTDyNQnyJ-r32Vz2wwf5UyZjl2mf-QzMs6W4WCQ/exec";

// ==========================================
// VARIABEL GLOBAL
// ==========================================
let globalTableData = [];       
let filteredTableData = [];     
let globalIsAdmin = false;      
let currentPage = 1;            
const rowsPerPage = 10; 
let isThrottled = false;

// ==========================================
// INIZIALISASI AWAL
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    resetDamageContainer();
    
    const numberIds = ['state', 'uid', 'searchUid'];
    numberIds.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener('input', function() {
                this.value = this.value.replace(/\D/g, '');
            });
        }
    });

    // Smart-fill Logic
    const uidInput = document.getElementById('uid');
    let lastFetchedUID = "";

    uidInput.addEventListener('input', function() {
        const currentVal = this.value.trim();
        if (lastFetchedUID !== "" && currentVal !== lastFetchedUID) {
            document.getElementById('state').value = '';
            document.getElementById('alliance').value = '';
            document.getElementById('nickname').value = '';
            lastFetchedUID = "";
        }
    });

    uidInput.addEventListener('blur', async function() {
        const uidVal = this.value.trim();
        if (uidVal.length < 5) return;
        try {
            const response = await fetch(API_URL, {
                method: 'POST',
                headers: { 'Content-Type': 'text/plain;charset=utf-8' },
                body: JSON.stringify({ action: 'fetch', uid: uidVal }),
                redirect: 'follow'
            });
            const result = await response.json();
            if (result.status === 'success' && result.data.length > 0) {
                const player = result.data[0]; 
                const parts = player.idAliansi.split('-');
                document.getElementById('state').value = parts[0];
                document.getElementById('alliance').value = parts[1];
                document.getElementById('nickname').value = player.nickname;
                lastFetchedUID = uidVal;
            }
        } catch (e) { console.log("Smart-fill error:", e); }
    });
});

// ==========================================
// UTILITY FUNCTIONS
// ==========================================
function formatSingkat(angka) {
    if (angka === 0 || !angka) return "-";
    if (angka >= 1000000000) return (angka / 1000000000).toFixed(1).replace(/\.0$/, '') + 'B';
    if (angka >= 1000000) return (angka / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
    if (angka >= 1000) return (angka / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return angka.toString();
}

function formatRibuan(angka) { return parseInt(angka).toLocaleString('id-ID'); }
function cleanNum(val) { return parseInt((val || "0").replace(/\D/g, '')) || 0; }

function switchTab(tabId, element) {
    document.querySelectorAll('.section').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.nav-link').forEach(el => el.classList.remove('active'));
    document.getElementById(tabId).classList.add('active');
    if(element) element.classList.add('active');
}

function toggleDetail(id) {
    const el = document.getElementById(id);
    const isVisible = el.style.display === 'block';
    document.querySelectorAll('.detail-row').forEach(d => d.style.display = 'none');
    el.style.display = isVisible ? 'none' : 'block';
}

function copyUID(uid, nickname) {
    navigator.clipboard.writeText(uid).then(() => {
        const toast = document.getElementById('copyToast');
        toast.innerText = `UID ${nickname} berhasil disalin!`;
        toast.style.display = 'block';
        setTimeout(() => { toast.style.display = 'none'; }, 2000);
    });
}

// ==========================================
// INPUT FORM LOGIC
// ==========================================
function addDamageField(defaultDate = null, isDeletable = true) {
    const container = document.getElementById('damage-container');
    const div = document.createElement('div');
    div.className = 'damage-entry';
    let deleteBtn = isDeletable ? `<button type="button" class="btn-delete-item" onclick="this.parentElement.remove()">×</button>` : '';

    div.innerHTML = `
        ${deleteBtn}
        <div class="grid-2" style="margin-bottom:0;">
            <div class="form-group" style="margin-bottom:0;">
                <label class="hero-class-label">Tanggal</label>
                <div class="input-box-clean"><input type="date" class="form-control tgl-input" required></div>
            </div>
            <div class="form-group" style="margin-bottom:0;">
                <label class="hero-class-label">Kerusakan (Damage)</label>
                <div class="input-box-clean"><input type="text" class="form-control dmg-input" inputmode="numeric" placeholder="Contoh: 500.000.000" required></div>
            </div>
        </div>
    `;
    container.appendChild(div);

    const dmgInput = div.querySelector('.dmg-input');
    dmgInput.addEventListener('input', function(e) {
        let value = e.target.value.replace(/\D/g, '');
        e.target.value = value ? parseInt(value, 10).toLocaleString('id-ID') : '';
    });

    if (defaultDate) div.querySelector('.tgl-input').value = defaultDate;
    else div.querySelector('.tgl-input').valueAsDate = new Date();
}

function resetDamageContainer() {
    document.getElementById('damage-container').innerHTML = '';
    addDamageField(null, false); 
}

document.getElementById('trackerForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    const records = [];
    document.querySelectorAll('.damage-entry').forEach(entry => {
        const dateVal = entry.querySelector('.tgl-input').value;
        const dmgVal = cleanNum(entry.querySelector('.dmg-input').value);
        if(dateVal && dmgVal > 0) records.push({ date: dateVal, damage: dmgVal });
    });

    if (records.length === 0) return alert("Data tidak valid!");
    const btn = document.querySelector('#trackerForm button[type="submit"]');
    btn.innerText = "Menyimpan..."; btn.disabled = true;

    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({
                action: 'save',
                state: document.getElementById('state').value,
                alliance: document.getElementById('alliance').value,
                accessCode: document.getElementById('accessCode').value.trim(),
                uid: document.getElementById('uid').value,
                nickname: document.getElementById('nickname').value,
                notes: document.getElementById('notes').value,
                records: records
            }),
            redirect: 'follow'
        });
        const result = await response.json();
        if(result.status === 'success') {
            alert(result.message);
            document.getElementById('trackerForm').reset();
            document.getElementById('accessCodeGroup').style.display = 'none';
            resetDamageContainer();
        } else if (result.status === 'require_code') {
            document.getElementById('accessCodeGroup').style.display = 'block';
            alert(result.message);
        } else { alert(result.message); }
    } catch (e) { alert("Error: " + e); }
    finally { btn.innerText = "Simpan Data"; btn.disabled = false; }
});

// ==========================================
// FETCH & STATISTICAL RENDER LOGIC
// ==========================================
async function fetchData() {
    const uidInput = document.getElementById('searchUid');
    const codeInput = document.getElementById('searchCode');
    if(!uidInput.value && !codeInput.value) return alert('Isi UID atau Kode!');
    const btn = document.querySelector('#view .btn-update');
    btn.innerText = "Mencari..."; btn.disabled = true;
    try {
        const response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify({ action: 'fetch', uid: uidInput.value, code: codeInput.value }),
            redirect: 'follow'
        });
        const result = await response.json();
        if (result.status === 'success') {
            globalIsAdmin = (result.access === 'edit');
            processData(result.data);
            uidInput.value = '';
            codeInput.value = '';
        } else { alert(result.message); }
    } catch (e) { alert("Error: " + e); }
    finally { btn.innerText = "Tampilkan Data"; btn.disabled = false; }
}

function processData(dataArray) {
    const grouped = {};
    dataArray.forEach(item => {
        if (!grouped[item.uid]) {
            grouped[item.uid] = { 
                uid: item.uid, 
                nickname: item.nickname, 
                idAliansi: item.idAliansi, 
                allDamages: [], 
                dates: {} 
            };
        }
        grouped[item.uid].allDamages.push(item.maxDamage);
        grouped[item.uid].dates[item.tanggal] = item.maxDamage;
    });

    globalTableData = Object.keys(grouped).map(k => {
        const p = grouped[k];
        const dmgs = p.allDamages;
        const maxDmg = Math.max(...dmgs);
        const minDmg = Math.min(...dmgs);
        const avgDmg = Math.round(dmgs.reduce((a, b) => a + b, 0) / dmgs.length);
        const stableDmg = dmgs.reduce((prev, curr) => 
            Math.abs(curr - avgDmg) < Math.abs(prev - avgDmg) ? curr : prev
        );

        return { ...p, max: maxDmg, min: minDmg, avg: avgDmg, stable: stableDmg };
    }).sort((a, b) => b.avg - a.avg);

    filteredTableData = [...globalTableData];
    currentPage = 1;
    setupInfiniteScrollUI();
    renderPage(1);
    initIntersectionObserver();
}

function setupInfiniteScrollUI() {
    const tableContainer = document.querySelector('.table-responsive');
    document.getElementById('emptyState').style.display = 'none';
    document.getElementById('tableContent').style.display = 'block';
    document.getElementById('tableControl').style.display = 'block';

    let headerHtml = `
        <div class="table-header">
            <div class="col-rank">#</div>
            <div class="col-pemain">PEMAIN</div>
            <div class="col-stat">MIN</div>
            <div class="col-stat">MAX</div>
            <div class="col-stat">STABIL</div>
            <div class="col-avg">AVG</div>
        </div>
        <div id="infinite-body"></div>
        <div id="scroll-anchor" style="height: 20px;"></div>
        <div id="loading-more" style="display:none; text-align:center; padding:10px; font-size:0.7rem; color:#a0aec0;">⏳ Memuat data...</div>`;

    tableContainer.innerHTML = headerHtml;
}

function renderPage(page) {
    const start = (page - 1) * rowsPerPage;
    const end = start + rowsPerPage;
    const pageData = filteredTableData.slice(start, end);
    const body = document.getElementById('infinite-body');

    let html = '';
    pageData.forEach((p, i) => {
        const rank = start + i + 1;
        html += `
            <div class="table-row-group">
                <div class="table-row-main" onclick="toggleDetail('detail-${p.uid}')">
                    <div class="col-rank">${rank}</div>
                    <div class="col-pemain">${p.nickname}</div>
                    <div class="col-stat">${formatSingkat(p.min)}</div>
                    <div class="col-stat" style="color:#2f855a; font-weight:800;">${formatSingkat(p.max)}</div>
                    <div class="col-stat" style="color:#667eea;">${formatSingkat(p.stable)}</div>
                    <div class="col-avg">${formatSingkat(p.avg)}</div>
                </div>
                <div id="detail-${p.uid}" class="detail-row">
                    <div class="detail-info-card">
                        <div style="display:flex;justify-content:space-between;margin-bottom:10px;">
                            <strong>📊 ANALISIS PLAYER</strong>
                            <button onclick="copyUID('${p.uid}', '${p.nickname}')" style="cursor:pointer;border:none;background:#edf2f7;padding:4px 8px;border-radius:6px;font-size:0.65rem;font-weight:700;">📋 UID</button>
                        </div>
                        <div style="font-size:0.75rem;line-height:1.6;margin-bottom:10px; background:#fff; padding:8px; border-radius:8px; border:1px solid #edf2f7;">
                            UID: <strong>${p.uid}</strong> | Avg: <strong>${formatRibuan(p.avg)}</strong>
                        </div>
                        <div style="font-weight:800; color:#a0aec0; margin-bottom:5px; font-size:0.65rem; text-transform:uppercase;">📅 Riwayat & Indikator</div>
                        <div style="background:#f8fafc; border-radius:10px; padding:10px; max-height:200px; overflow-y:auto;">`;
        
        Object.keys(p.dates).sort((a,b) => new Date(b) - new Date(a)).forEach(tgl => {
            const currentDmg = p.dates[tgl];
            let indicator = "";
            let color = "#718096";
            let bg = "transparent";

            if (currentDmg === p.max) { indicator = "🔼"; color = "#2f855a"; bg = "#f0fff4"; }
            else if (currentDmg === p.min) { indicator = "🔽"; color = "#e53e3e"; bg = "#fff5f5"; }
            else if (currentDmg === p.stable) { indicator = "〓"; color = "#3182ce"; bg = "#ebf8ff"; }

            html += `
                <div style="display:flex; justify-content:space-between; padding:8px; border-radius:6px; margin-bottom:4px; background:${bg}; font-size:0.75rem; color:${color}; border-bottom:1px solid rgba(0,0,0,0.03);">
                    <span>${indicator} ${new Date(tgl).toLocaleDateString('id-ID', {day:'numeric', month:'short'})}</span>
                    <strong style="font-family:monospace;">${formatRibuan(currentDmg)}</strong>
                </div>`;
        });

        html += `</div>
                        ${globalIsAdmin ? `<button class="btn-update" style="margin-top:12px; padding:12px; font-size:0.75rem;" onclick="editPlayer('${p.uid}','${p.nickname}','${p.idAliansi}')">✏️ EDIT DATA PEMAIN</button>` : ''}
                    </div>
                </div>
            </div>`;
    });
    body.insertAdjacentHTML('beforeend', html);
}

function initIntersectionObserver() {
    const anchor = document.getElementById('scroll-anchor');
    const observer = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && !isThrottled) {
            const totalPages = Math.ceil(filteredTableData.length / rowsPerPage);
            if (currentPage < totalPages) {
                isThrottled = true;
                document.getElementById('loading-more').style.display = 'block';
                setTimeout(() => {
                    currentPage++;
                    renderPage(currentPage);
                    isThrottled = false;
                    document.getElementById('loading-more').style.display = 'none';
                }, 400);
            }
        }
    }, { threshold: 0.1 });
    observer.observe(anchor);
}

function handleSearchFilter() {
    const q = document.getElementById('filterTable').value.toLowerCase();
    filteredTableData = globalTableData.filter(p => p.nickname.toLowerCase().includes(q) || p.uid.includes(q));
    currentPage = 1; 
    setupInfiniteScrollUI();
    renderPage(1);
}

function editPlayer(uid, nick, idAliansi) {
    switchTab('input', document.querySelectorAll('.nav-link')[0]);
    const parts = idAliansi.split('-');
    document.getElementById('state').value = parts[0];
    document.getElementById('alliance').value = parts[1];
    document.getElementById('uid').value = uid;
    document.getElementById('nickname').value = nick;
    document.getElementById('accessCodeGroup').style.display = 'block';
    window.scrollTo({ top: 0, behavior: 'smooth' });
}