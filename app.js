class PeakPlanApp {
  constructor() {
    this.currentStep = 'foundation';
    this.currentTheme = localStorage.getItem('theme') || 'light';
    this.zoomLevel = 100;
    this.init();
  }

  init() {
    this.applyTheme();
    this.bindEvents();
    this.calculateFillRatio();
    this.updateSummary();
    console.log('✅ تم تحميل مخطط القمة بنجاح');
  }

  applyTheme() {
    document.documentElement.setAttribute('data-theme', this.currentTheme);
    const icon = document.querySelector('#btnTheme i');
    if (icon) icon.className = this.currentTheme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
  }

  toggleTheme() {
    this.currentTheme = this.currentTheme === 'light' ? 'dark' : 'light';
    localStorage.setItem('theme', this.currentTheme);
    this.applyTheme();
  }

  switchStep(stepName) {
    this.currentStep = stepName;
    document.querySelectorAll('.step-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.step === stepName);
    });
    document.querySelectorAll('.step-content').forEach(content => {
      content.classList.toggle('active', content.id === `step-${stepName}`);
    });
  }

  calculateFillRatio() {
    const conduitSize = parseFloat(document.getElementById('conduitSize').value);
    const wiresCount = parseInt(document.getElementById('wiresInConduit').value);
    const wireSizeVal = document.getElementById('wireSize').value;
    const wireSize = wireSizeVal === 'auto' ? 2.5 : parseFloat(wireSizeVal);

    const conduitArea = Math.PI * Math.pow(conduitSize / 2, 2);
    const wireArea = Math.PI * Math.pow((wireSize * 0.8 + 1.2) / 2, 2);
    const totalWiresArea = wiresCount * wireArea;
    const fillRatio = (totalWiresArea / conduitArea) * 100;

    document.getElementById('fillRatio').textContent = fillRatio.toFixed(1) + '%';
    const statusEl = document.getElementById('fillStatus');
    statusEl.className = 'calc-status';

    if (fillRatio <= 40) {
      statusEl.innerHTML = '<i class="fas fa-check-circle"></i> ضمن الحد المسموح (≤ 40%)';
    } else if (fillRatio <= 60) {
      statusEl.classList.add('warning');
      statusEl.innerHTML = '<i class="fas fa-exclamation-triangle"></i> قريب من الحد الأقصى';
    } else {
      statusEl.classList.add('danger');
      statusEl.innerHTML = '<i class="fas fa-times-circle"></i> تجاوز الحد - استخدم تيوب أكبر';
    }
  }

  applyPresetHeight(height) {
    document.getElementById('boxHeight').value = height;
  }

  updateSummary() {
    const data = JSON.parse(localStorage.getItem('peakPlanData') || '{}');
    document.getElementById('totalConduit').textContent = data.totalConduit || 0;
    document.getElementById('totalWires').textContent = data.totalWires || 0;
    document.getElementById('totalBoxes').textContent = data.totalBoxes || 0;
    document.getElementById('totalBreakers').textContent = document.getElementById('breakersCount').value;
  }

  generateBoQ() {
    const items = [
      { item:1, description:'تيوب PVC 20مم', quantity:150, unit:'متر', price:3.5 },
      { item:2, description:'سلك 1.5مم² (إنارة)', quantity:300, unit:'متر', price:2.0 },
      { item:3, description:'سلك 2.5مم² (مآخذ)', quantity:450, unit:'متر', price:3.5 },
      { item:4, description:'علب كهربائية مفردة', quantity:25, unit:'قطعة', price:5.0 },
      { item:5, description:'قواطع MCB 16A', quantity:12, unit:'قطعة', price:45.0 },
      { item:6, description:'قواطع RCCB 40A', quantity:2, unit:'قطعة', price:250.0 },
      { item:7, description:'لوحة توزيع 24 خط', quantity:1, unit:'لوحة', price:850.0 }
    ];
    const tbody = document.getElementById('boqBody');
    tbody.innerHTML = '';
    let grandTotal = 0;
    items.forEach(i => {
      const total = i.quantity * i.price;
      grandTotal += total;
      const row = document.createElement('tr');
      row.innerHTML = `<td>${i.item}</td><td>${i.description}</td><td>${i.quantity}</td><td>${i.unit}</td><td>${i.price.toFixed(2)}</td><td>${total.toFixed(2)}</td>`;
      tbody.appendChild(row);
    });
    document.getElementById('grandTotal').textContent = grandTotal.toFixed(2);
    document.getElementById('boqModal').classList.add('active');
  }

  saveProjectData() {
    const data = {
      totalConduit: Math.floor(Math.random() * 200) + 50,
      totalWires: Math.floor(Math.random() * 800) + 200,
      totalBoxes: parseInt(document.getElementById('breakersCount').value) * 3,
      step: this.currentStep
    };
    localStorage.setItem('peakPlanData', JSON.stringify(data));
    this.updateSummary();
    this.showNotification('تم حفظ المشروع بنجاح', 'success');
  }

  showNotification(message, type = 'info') {
    const n = document.createElement('div');
    n.style.cssText = `position:fixed; top:80px; left:20px; background:var(--surface-color); color:var(--text-color); padding:12px 20px; border-radius:8px; box-shadow:0 10px 15px rgba(0,0,0,0.1); border-right:4px solid ${type==='success'?'#10b981':'#2563eb'}; z-index:2000; transition:all 0.3s;`;
    n.innerHTML = `<i class="fas fa-${type==='success'?'check-circle':'info-circle'}"></i> ${message}`;
    document.body.appendChild(n);
    setTimeout(() => { n.style.opacity='0'; setTimeout(()=>n.remove(),300); }, 3000);
  }

  bindEvents() {
    document.getElementById('btnTheme').addEventListener('click', () => this.toggleTheme());
    document.querySelectorAll('.step-btn').forEach(btn => {
      btn.addEventListener('click', () => this.switchStep(btn.dataset.step));
    });
    ['conduitSize','wiresInConduit','wireSize'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', () => this.calculateFillRatio());
    });
    document.querySelectorAll('.preset-btn').forEach(btn => {
      btn.addEventListener('click', () => this.applyPresetHeight(btn.dataset.height));
    });
    document.getElementById('btnNew').addEventListener('click', () => {
      if (confirm('هل تريد مشروع جديد؟')) { localStorage.removeItem('peakPlanData'); location.reload(); }
    });
    document.getElementById('btnSave').addEventListener('click', () => this.saveProjectData());
    document.getElementById('btnBoQ').addEventListener('click', () => this.generateBoQ());
    document.getElementById('closeBoQ').addEventListener('click', () => {
      document.getElementById('boqModal').classList.remove('active');
    });
    document.getElementById('btnZoomIn').addEventListener('click', () => {
      this.zoomLevel = Math.min(this.zoomLevel + 10, 200);
      document.getElementById('zoomLevel').innerHTML = `<i class="fas fa-search"></i> التكبير: ${this.zoomLevel}%`;
    });
    document.getElementById('btnZoomOut').addEventListener('click', () => {
      this.zoomLevel = Math.max(this.zoomLevel - 10, 50);
      document.getElementById('zoomLevel').innerHTML = `<i class="fas fa-search"></i> التكبير: ${this.zoomLevel}%`;
    });
    document.querySelectorAll('.canvas-btn[data-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.canvas-btn[data-view]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
      });
    });
    const canvas = document.getElementById('canvas');
    canvas.addEventListener('mousemove', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = Math.round(e.clientX - rect.left);
      const y = Math.round(e.clientY - rect.top);
      document.getElementById('cursorPos').innerHTML = `<i class="fas fa-crosshairs"></i> X: ${x}, Y: ${y}`;
    });
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.key === 's') { e.preventDefault(); this.saveProjectData(); }
    });
  }
}

document.addEventListener('DOMContentLoaded', () => { window.app = new PeakPlanApp(); });
