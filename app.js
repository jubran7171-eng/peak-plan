class PeakPlanApp {
  constructor() {
    this.svg = document.getElementById('drawingSvg');
    this.elementsGroup = document.getElementById('elementsGroup');
    this.tempGroup = document.getElementById('tempGroup');
    this.canvasContainer = document.getElementById('canvasContainer');

    this.currentTool = 'wall';
    this.currentStep = 'foundation';
    this.stepOrder = ['foundation', 'conduit', 'wires', 'whitening', 'final'];
    this.isDrawing = false;
    this.startPoint = null;
    this.tempElement = null;
    this.elements = [];
    this.undoStack = [];
    this.zoom = 100;
    this.pendingBoxPosition = null;
    this.selectedElement = null;
    this.conduitStart = null;

    this.init();
  }

  init() {
    this.bindTools();
    this.bindCanvas();
    this.bindSteps();
    this.bindNavigation();
    this.bindButtons();
    this.bindBoxModal();
    this.bindZoom();
    this.loadProject();
    this.updateStatus();
    console.log('✅ مخطط القمة جاهز');
  }

  // ============ أدوات الرسم ============
  bindTools() {
    document.querySelectorAll('.tool-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.currentTool = btn.dataset.tool;
        this.svg.className.baseVal = 'tool-' + this.currentTool;
        document.getElementById('statusTool').textContent = btn.textContent;
        this.conduitStart = null;
      });
    });
  }

  // ============ أحداث الرسم ============
  bindCanvas() {
    this.svg.addEventListener('mousedown', e => this.startDrawing(e));
    this.svg.addEventListener('mousemove', e => this.draw(e));
    this.svg.addEventListener('mouseup', e => this.endDrawing(e));
    this.svg.addEventListener('mouseleave', e => this.endDrawing(e));

    this.svg.addEventListener('touchstart', e => { e.preventDefault(); this.startDrawing(e.touches[0]); }, { passive: false });
    this.svg.addEventListener('touchmove', e => { e.preventDefault(); this.draw(e.touches[0]); }, { passive: false });
    this.svg.addEventListener('touchend', e => { e.preventDefault(); this.endDrawing(this.lastTouch); }, { passive: false });
    this.svg.addEventListener('touchcancel', () => this.cancelDrawing());
  }

  getPoint(e) {
    const rect = this.svg.getBoundingClientRect();
    const scale = this.zoom / 100;
    return {
      x: (e.clientX - rect.left) / scale,
      y: (e.clientY - rect.top) / scale
    };
  }

  startDrawing(e) {
    this.lastTouch = e;
    const point = this.getPoint(e);

    if (this.currentTool === 'box') {
      this.pendingBoxPosition = point;
      this.openBoxModal();
      return;
    }

    if (this.currentTool === 'erase') {
      this.handleErase(point);
      return;
    }

    if (this.currentTool === 'select') {
      this.handleSelect(point);
      return;
    }

    if (this.currentTool === 'conduit') {
      if (!this.conduitStart) {
        this.conduitStart = point;
        this.updateStatus('انقر على النقطة الثانية لإنهاء التيوب');
        return;
      } else {
        this.addConduit(this.conduitStart, point);
        this.conduitStart = null;
        return;
      }
    }

    this.isDrawing = true;
    this.startPoint = point;
    this.tempElement = this.createTempElement(point);
    if (this.tempElement) this.tempGroup.appendChild(this.tempElement);
  }

  draw(e) {
    this.lastTouch = e;
    const point = this.getPoint(e);
    document.getElementById('statusCoords').textContent = `X: ${Math.round(point.x)}, Y: ${Math.round(point.y)}`;

    if (!this.isDrawing || !this.tempElement) return;
    this.updateTempElement(point);
  }

  endDrawing(e) {
    if (!this.isDrawing) return;
    const point = this.getPoint(e);
    this.isDrawing = false;

    if (this.tempElement) {
      this.tempElement.remove();
      this.tempElement = null;
    }

    if (!this.startPoint) return;
    const dx = Math.abs(point.x - this.startPoint.x);
    const dy = Math.abs(point.y - this.startPoint.y);
    if (dx < 5 && dy < 5) return;

    switch (this.currentTool) {
      case 'wall': this.addWall(this.startPoint, point); break;
      case 'wire': this.addWire(this.startPoint, point); break;
      case 'door': this.addDoor(this.startPoint, point); break;
      case 'window': this.addWindow(this.startPoint, point); break;
    }
    this.startPoint = null;
    this.updateStatus();
  }

  cancelDrawing() {
    this.isDrawing = false;
    this.startPoint = null;
    if (this.tempElement) { this.tempElement.remove(); this.tempElement = null; }
  }

  createTempElement(p) {
    const color = document.getElementById('wallColor').value;
    const wireColor = document.getElementById('wireColor').value;
    switch (this.currentTool) {
      case 'wall': return this.svgLine(p.x, p.y, p.x, p.y, 'wall', color);
      case 'wire': return this.svgLine(p.x, p.y, p.x, p.y, 'wire', wireColor);
      case 'door': return this.svgLine(p.x, p.y, p.x, p.y, 'door');
      case 'window': return this.svgLine(p.x, p.y, p.x, p.y, 'window');
      case 'conduit': return this.svgLine(p.x, p.y, p.x, p.y, 'conduit');
    }
    return null;
  }

  updateTempElement(p) {
    if (!this.tempElement) return;
    this.tempElement.setAttribute('x2', p.x);
    this.tempElement.setAttribute('y2', p.y);
  }

  // ============ إضافة عناصر ============
  addWall(p1, p2) {
    const color = document.getElementById('wallColor').value;
    const el = this.svgLine(p1.x, p1.y, p2.x, p2.y, 'wall', color);
    this.addElement({ type: 'wall', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, color, node: el });
  }

  addWire(p1, p2) {
    const color = document.getElementById('wireColor').value;
    const size = document.getElementById('wireSize').value;
    const el = this.svgLine(p1.x, p1.y, p2.x, p2.y, 'wire', color);
    this.addElement({ type: 'wire', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, color, size, node: el });
  }

  addConduit(p1, p2) {
    const el = this.svgLine(p1.x, p1.y, p2.x, p2.y, 'conduit');
    this.addElement({ type: 'conduit', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, node: el });
  }

  addDoor(p1, p2) {
    const el = this.svgLine(p1.x, p1.y, p2.x, p2.y, 'door');
    this.addElement({ type: 'door', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, node: el });
  }

  addWindow(p1, p2) {
    const size = document.getElementById('windowSize').value;
    const el = this.svgLine(p1.x, p1.y, p2.x, p2.y, 'window');
    this.addElement({ type: 'window', x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, size, node: el });
  }

  addBox(p, data) {
    const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
    const rect = this.svgRect(p.x - 12, p.y - 12, 24, 24, 'box-rect');
    const text = this.svgText(p.x, p.y, this.getBoxSymbol(data.symbol), 'box-symbol');
    g.appendChild(rect);
    g.appendChild(text);
    this.elementsGroup.appendChild(g);
    this.addElement({ type: 'box', x: p.x, y: p.y, ...data, node: g });
  }

  getBoxSymbol(s) {
    return { single: '○', double: '◎', triple: '◉', quad: '⊕' }[s] || '○';
  }

  addElement(data) {
    this.elements.push(data);
    this.undoStack.push(data);
    this.elementsGroup.appendChild(data.node);
    this.updateStatus();
  }

  // ============ حذف وتحديد ============
  handleErase(p) {
    const target = this.findElementAt(p);
    if (target) {
      target.node.remove();
      this.elements = this.elements.filter(e => e !== target);
      this.updateStatus('تم الحذف');
    }
  }

  handleSelect(p) {
    const target = this.findElementAt(p);
    if (this.selectedElement) this.selectedElement.node.classList.remove('selected');
    if (target) {
      this.selectedElement = target;
      target.node.classList.add('selected');
      this.updateStatus(`محدد: ${target.type}`);
    }
  }

  findElementAt(p) {
    return this.elements.find(el => {
      if (el.type === 'box') {
        return Math.abs(el.x - p.x) < 15 && Math.abs(el.y - p.y) < 15;
      }
      return this.distToLine(p, { x: el.x1, y: el.y1 }, { x: el.x2, y: el.y2 }) < 8;
    });
  }

  distToLine(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y;
    const len2 = dx * dx + dy * dy;
    if (len2 === 0) return Math.hypot(p.x - a.x, p.y - a.y);
    let t = ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }

  // ============ أدوات SVG ============
  svgLine(x1, y1, x2, y2, cls, color) {
    const l = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    l.setAttribute('x1', x1); l.setAttribute('y1', y1);
    l.setAttribute('x2', x2); l.setAttribute('y2', y2);
    l.setAttribute('class', cls);
    if (color) l.style.stroke = color;
    return l;
  }
  svgRect(x, y, w, h, cls) {
    const r = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    r.setAttribute('x', x); r.setAttribute('y', y);
    r.setAttribute('width', w); r.setAttribute('height', h);
    r.setAttribute('rx', 3);
    r.setAttribute('class', cls);
    return r;
  }
  svgText(x, y, t, cls) {
    const txt = document.createElementNS('http://www.w3.org/2000/svg', 'text');
    txt.setAttribute('x', x); txt.setAttribute('y', y);
    txt.setAttribute('class', cls);
    txt.textContent = t;
    return txt;
  }

  // ============ نافذة العلبة ============
  bindBoxModal() {
    document.getElementById('btnBoxConfirm').addEventListener('click', () => {
      if (!this.pendingBoxPosition) return;
      const data = {
        height: document.getElementById('boxHeight').value,
        contents: Array.from(document.getElementById('boxContent').selectedOptions).map(o => o.value),
        symbol: document.getElementById('boxSymbol').value
      };
      this.addBox(this.pendingBoxPosition, data);
      this.pendingBoxPosition = null;
      document.getElementById('boxModal').classList.remove('active');
    });
    document.getElementById('btnBoxCancel').addEventListener('click', () => {
      this.pendingBoxPosition = null;
      document.getElementById('boxModal').classList.remove('active');
    });
  }

  openBoxModal() {
    document.getElementById('boxModal').classList.add('active');
  }

  // ============ الخطوات ============
  bindSteps() {
    document.querySelectorAll('.step-tab').forEach(tab => {
      tab.addEventListener('click', () => this.switchStep(tab.dataset.step));
    });
  }

  switchStep(step) {
    this.currentStep = step;
    document.querySelectorAll('.step-tab').forEach(t => t.classList.toggle('active', t.dataset.step === step));
    document.querySelectorAll('.step-panel').forEach(p => p.classList.toggle('active', p.id === 'panel-' + step));
  }

  bindNavigation() {
    document.getElementById('btnPrev').addEventListener('click', () => {
      const i = this.stepOrder.indexOf(this.currentStep);
      if (i > 0) this.switchStep(this.stepOrder[i - 1]);
    });
    document.getElementById('btnNext').addEventListener('click', () => {
      const i = this.stepOrder.indexOf(this.currentStep);
      if (i < this.stepOrder.length - 1) this.switchStep(this.stepOrder[i + 1]);
    });
    document.getElementById('btnBack').addEventListener('click', () => {
      const i = this.stepOrder.indexOf(this.currentStep);
      if (i > 0) this.switchStep(this.stepOrder[i - 1]);
    });
    document.getElementById('btnBackToPlan').addEventListener('click', () => {
      this.switchStep('foundation');
      document.body.classList.remove('sidebar-open');
    });
    document.getElementById('btnTogglePanel').addEventListener('click', () => {
      document.body.classList.toggle('sidebar-open');
      document.body.classList.toggle('panel-collapsed');
    });
  }

  // ============ الأزرار العلوية ============
  bindButtons() {
    document.getElementById('btnNew').addEventListener('click', () => {
      if (confirm('مشروع جديد؟ سيتم حذف المخطط الحالي.')) {
        this.elements.forEach(e => e.node.remove());
        this.elements = [];
        this.undoStack = [];
        localStorage.removeItem('peakPlanElements');
        this.updateStatus('مشروع جديد');
      }
    });
    document.getElementById('btnSave').addEventListener('click', () => this.saveProject());
    document.getElementById('btnOpen').addEventListener('click', () => this.loadProject());
    document.getElementById('btnUndo').addEventListener('click', () => this.undo());
    document.getElementById('btnPDF').addEventListener('click', () => this.exportPDF());
    document.getElementById('btnFinishWall').addEventListener('click', () => {
      this.updateStatus('تم إنهاء الجدار');
      this.switchStep('conduit');
    });
    document.getElementById('btnUpdateConduit').addEventListener('click', () => {
      const rot = document.getElementById('rotation').value;
      const tilt = document.getElementById('tilt').value;
      this.elementsGroup.style.transform = `rotate(${rot}deg)`;
      this.updateStatus(`تحديث: تدوير ${rot}°، ميل ${tilt}°`);
    });
    document.getElementById('btnUpdateWires').addEventListener('click', () => {
      const color = document.getElementById('wireColor').value;
      this.elements.filter(e => e.type === 'wire').forEach(e => e.node.style.stroke = color);
      this.updateStatus('تم تحديث الأسلاك');
    });
    document.getElementById('rotation').addEventListener('input', e => {
      document.getElementById('rotVal').textContent = e.target.value + '°';
    });
    document.getElementById('tilt').addEventListener('input', e => {
      document.getElementById('tiltVal').textContent = e.target.value + '°';
    });
    document.querySelectorAll('.view-btn[data-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.view-btn[data-view]').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        this.updateStatus('عرض: ' + btn.textContent);
      });
    });
  }

  undo() {
    const last = this.undoStack.pop();
    if (last) {
      last.node.remove();
      this.elements = this.elements.filter(e => e !== last);
      this.updateStatus('تراجع');
    }
  }

  // ============ التكبير ============
  bindZoom() {
    document.getElementById('btnZoomIn').addEventListener('click', () => {
      this.zoom = Math.min(this.zoom + 10, 200);
      this.applyZoom();
    });
    document.getElementById('btnZoomOut').addEventListener('click', () => {
      this.zoom = Math.max(this.zoom - 10, 50);
      this.applyZoom();
    });
    document.getElementById('btnFullscreen').addEventListener('click', () => {
      if (!document.fullscreenElement) this.canvasContainer.requestFullscreen();
      else document.exitFullscreen();
    });
  }

  applyZoom() {
    this.elementsGroup.style.transform = `scale(${this.zoom / 100})`;
    this.elementsGroup.style.transformOrigin = 'center';
    document.getElementById('statusZoom').textContent = this.zoom + '%';
  }

  // ============ الحفظ والتحميل ============
  saveProject() {
    const data = this.elements.map(e => {
      const { node, ...rest } = e;
      return rest;
    });
    localStorage.setItem('peakPlanElements', JSON.stringify(data));
    this.updateStatus('💾 تم الحفظ');
  }

  loadProject() {
    const saved = localStorage.getItem('peakPlanElements');
    if (!saved) return;
    this.elements.forEach(e => e.node.remove());
    this.elements = [];
    const data = JSON.parse(saved);
    data.forEach(item => {
      let node;
      if (item.type === 'box') {
        node = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        node.appendChild(this.svgRect(item.x - 12, item.y - 12, 24, 24, 'box-rect'));
        node.appendChild(this.svgText(item.x, item.y, this.getBoxSymbol(item.symbol), 'box-symbol'));
      } else {
        const cls = item.type === 'wall' ? 'wall' : item.type === 'wire' ? 'wire' : item.type === 'conduit' ? 'conduit' : item.type === 'door' ? 'door' : 'window';
        node = this.svgLine(item.x1, item.y1, item.x2, item.y2, cls, item.color);
      }
      this.elements.push({ ...item, node });
      this.elementsGroup.appendChild(node);
    });
    this.updateStatus('📂 تم التحميل');
  }

  exportPDF() {
    const svgData = new XMLSerializer().serializeToString(this.svg);
    const blob = new Blob([svgData], { type: 'image/svg+xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'peak-plan.svg';
    a.click();
    this.updateStatus('📤 تم التصدير');
  }

  updateStatus(msg) {
    if (msg) {
      document.getElementById('statusTool').textContent = msg;
      setTimeout(() => {
        const btn = document.querySelector('.tool-btn.active');
        if (btn) document.getElementById('statusTool').textContent = btn.textContent;
      }, 2000);
    }
    const walls = this.elements.filter(e => e.type === 'wall').length;
    const boxes = this.elements.filter(e => e.type === 'box').length;
    const conduits = this.elements.filter(e => e.type === 'conduit');
    const totalLen = conduits.reduce((s, c) => s + Math.hypot(c.x2 - c.x1, c.y2 - c.y1) / 20, 0);

    document.getElementById('statWalls').value = walls;
    document.getElementById('statBoxes').value = boxes;
    document.getElementById('statConduit').value = totalLen.toFixed(1);
    document.getElementById('statusCount').textContent = `${this.elements.length} عنصر`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  window.app = new PeakPlanApp();
});
