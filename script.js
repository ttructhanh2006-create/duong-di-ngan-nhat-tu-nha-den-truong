

document.addEventListener("DOMContentLoaded", () => {
  const canvas = document.getElementById("mapCanvas");
  const ctx = canvas.getContext("2d");

  function resizeCanvasToDisplaySize() {
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
  }
  window.addEventListener("resize", () => { resizeCanvasToDisplaySize(); draw(); });

  resizeCanvasToDisplaySize();

  let nodes = [];
  let edges = [];
  let selectedNode = null;
  let shortestPath = [];
  let animatedEdges = [];
  let bgImage = null;

  const selA = document.getElementById("selA");
  const selB = document.getElementById("selB");
  const startSel = document.getElementById("startSel");
  const endSel = document.getElementById("endSel");
  const weightInput = document.getElementById("weightInput");
  const bgInput = document.getElementById("bgInput");
  const btnConnect = document.getElementById("btnConnect");
  const btnRun = document.getElementById("btnRun");

  bgInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const img = new Image();
    img.onload = function() { bgImage = img; draw(); };
    img.src = URL.createObjectURL(file);
  });

  function getNodeAt(mx, my) {
    for (let n of nodes) {
      if (Math.hypot(n.x - mx, n.y - my) <= 12) return n;
    }
    return null;
  }

  function getEdgeAt(mx, my) {
    for (let e of edges) {
      const A = nodes.find(n => n.id === e.from);
      const B = nodes.find(n => n.id === e.to);
      if (!A || !B) continue;
      const dx = B.x - A.x, dy = B.y - A.y;
      const len2 = dx*dx + dy*dy;
      const t = ((mx - A.x) * dx + (my - A.y) * dy) / len2;
      if (t < 0 || t > 1) continue;
      const px = A.x + dx * t, py = A.y + dy * t;
      if (Math.hypot(px - mx, py - my) <= 8) return e;
    }
    return null;
  }

  /* ---------- Update dropdowns ---------- */
  function updateSelectors(){
    const list = [selA, selB, startSel, endSel];
    const oldVals = list.map(el => el.value);
    list.forEach(el => el.innerHTML = "");
    nodes.forEach(n => {
      const opt = document.createElement("option");
      opt.value = n.id;
      opt.textContent = n.id;
      list.forEach(el => el.appendChild(opt.cloneNode(true)));
    });
    // restore values if possible
    list.forEach((el,idx) => {
      const v = oldVals[idx];
      if (v && Array.from(el.options).some(o => o.value === v)) el.value = v;
    });
  }

  btnConnect.addEventListener("click", () => {
    const A = selA.value, B = selB.value;
    let w = parseFloat(weightInput.value);
    if (!A || !B) { alert("Chưa chọn hai địa điểm để nối."); return; }
    if (A === B) { alert("Hai địa điểm phải khác nhau."); return; }
    if (isNaN(w) || w <= 0) { alert("Khoảng cách phải là số dương."); return; }
    const exists = edges.some(e => (e.from === A && e.to === B) || (e.from === B && e.to === A));
    if (exists) { alert("Đường này đã tồn tại."); return; }
    edges.push({ from: A, to: B, weight: w, id: Date.now() + Math.random() });
    shortestPath = [];
    draw();
  });

  function runDijkstraInternal(start, end) {
    const dist = {}; const parent = {};
    nodes.forEach(n => { dist[n.id] = Infinity; parent[n.id] = null; });
    if (!dist.hasOwnProperty(start) || !dist.hasOwnProperty(end)) return null;
    dist[start] = 0;
    const pq = [{ id: start, dist: 0 }];
    while (pq.length) {
      pq.sort((a,b) => a.dist - b.dist);
      const cur = pq.shift();
      const id = cur.id;
      if (cur.dist !== dist[id]) continue;
      if (id === end) break;
      const neighbors = edges.filter(e => e.from === id || e.to === id);
      for (let e of neighbors) {
        const next = (e.from === id) ? e.to : e.from;
        const alt = dist[id] + e.weight;
        if (alt < dist[next]) {
          dist[next] = alt;
          parent[next] = id;
          pq.push({ id: next, dist: alt });
        }
      }
    }
    if (dist[end] === Infinity) return null;
    const path = []; let cur = end;
    while (cur !== null) { path.push(cur); cur = parent[cur]; }
    return path.reverse();
  }

  btnRun.addEventListener("click", () => {
    const start = startSel.value, end = endSel.value;
    if (!start || !end) { alert("Chọn điểm đi và điểm đến."); return; }
    if (start === end) { alert("Điểm đi và đến trùng nhau."); return; }
    const path = runDijkstraInternal(start, end);
    if (!path) { alert("Không có đường nối giữa hai điểm."); shortestPath = []; draw(); return; }
    shortestPath = path;
    animateShortestPath();
    draw();
  });

  canvas.addEventListener("click", (ev) => {
    const rect = canvas.getBoundingClientRect();
    const mx = (ev.clientX - rect.left);
    const my = (ev.clientY - rect.top);

    const edge = getEdgeAt(mx, my);
    if (edge) {
      const newW = prompt(`Sửa khoảng cách từ ${edge.from} → ${edge.to}:`, edge.weight);
      if (newW !== null && !isNaN(parseFloat(newW)) && parseFloat(newW) > 0) {
        edge.weight = parseFloat(newW);
        shortestPath = [];
        draw();
      }
      return;
    }

    const node = getNodeAt(mx, my);
    if (!node) {
      const name = prompt("Tên địa điểm mới (ví dụ: Nhà, Trường, Công viên...):");
      if (!name || !name.trim()) return;
      const id = name.trim();
      if (nodes.some(n => n.id.toLowerCase() === id.toLowerCase())) {
        alert("Tên địa điểm đã tồn tại.");
        return;
      }
      nodes.push({ id, x: mx, y: my });
      updateSelectors();
      draw();
      return;
    }

    if (!selectedNode) {
      selectedNode = node;
      draw();
      return;
    }

    if (selectedNode.id !== node.id) {
      let w = parseFloat(weightInput.value);
      if (isNaN(w) || w <= 0) {
        let tmp = prompt(`Khoảng cách giữa "${selectedNode.id}" và "${node.id}" (m):`, "100");
        w = parseFloat(tmp);
      }
      if (!isNaN(w) && w > 0) {
        const exists = edges.some(e => (e.from === selectedNode.id && e.to === node.id) || (e.from === node.id && e.to === selectedNode.id));
        if (!exists) edges.push({ from: selectedNode.id, to: node.id, weight: w, id: Date.now() + Math.random() });
        else alert("Đã có đường nối rồi.");
      }
    }
    selectedNode = null;
    shortestPath = [];
    draw();
  });

  canvas.addEventListener("contextmenu", (ev) => {
    ev.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const mx = (ev.clientX - rect.left);
    const my = (ev.clientY - rect.top);
    const n = getNodeAt(mx, my);
    if (n && confirm(`Xóa địa điểm "${n.id}"?`)) {
      nodes = nodes.filter(x => x.id !== n.id);
      edges = edges.filter(e => e.from !== n.id && e.to !== n.id);
      selectedNode = null;
      shortestPath = [];
      updateSelectors();
      draw();
    }
  });

  function animateShortestPath() {
    animatedEdges = [];
    if (shortestPath.length < 2) return;
    const steps = [];
    for (let i = 0; i < shortestPath.length - 1; i++) {
      const u = shortestPath[i], v = shortestPath[i+1];
      const e = edges.find(edge => (edge.from === u && edge.to === v) || (edge.from === v && edge.to === u));
      if (e) steps.push(e);
    }
    steps.forEach((edge, idx) => {
      setTimeout(() => { animatedEdges.push(edge.id); draw(); }, idx * 350);
    });
  }

  function draw() {
    resizeCanvasToDisplaySize();
    ctx.clearRect(0,0,canvas.width,canvas.height);

    if (bgImage) {
      ctx.drawImage(bgImage, 0, 0, canvas.clientWidth, canvas.clientHeight);
    } else {
      ctx.save();
      ctx.strokeStyle = "rgba(10,10,10,0.04)";
      ctx.lineWidth = 1;
      const step = 40;
      for (let x = 0; x <= canvas.clientWidth; x += step) {
        ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,canvas.clientHeight); ctx.stroke();
      }
      for (let y = 0; y <= canvas.clientHeight; y += step) {
        ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(canvas.clientWidth,y); ctx.stroke();
      }
      ctx.restore();
    }

    edges.forEach(e => {
      const A = nodes.find(n => n.id === e.from);
      const B = nodes.find(n => n.id === e.to);
      if (!A || !B) return;
      const isAnim = animatedEdges.includes(e.id);
      ctx.beginPath();
      ctx.moveTo(A.x, A.y);
      ctx.lineTo(B.x, B.y);
      ctx.strokeStyle = isAnim ? "#ff0000ff" : "rgba(60,60,60,0.55)";
      ctx.lineWidth = isAnim ? 5 : 2;
      ctx.lineCap = "round";
      ctx.stroke();

      const mx = (A.x + B.x)/2;
      const my = (A.y + B.y)/2;
      const txt = `${e.weight}m`;
      ctx.font = "12px Inter, Arial";
      const metrics = ctx.measureText(txt);
      const padH = 8, padV = 6;
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.fillRect(mx - metrics.width/2 - padH/2, my - padV, metrics.width + padH, padV*2);
      ctx.fillStyle = isAnim ? "#ff0000ff" : "#222";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(txt, mx, my);
    });

    nodes.forEach(n => {
      const isSelected = selectedNode && selectedNode.id === n.id;
      const isInPath = shortestPath.includes(n.id);

      if (isInPath) {
        ctx.beginPath();
        ctx.arc(n.x, n.y, 14, 0, Math.PI*2);
        ctx.fillStyle = "rgba(26,115,232,0.12)";
        ctx.fill();
      }

      ctx.beginPath();
      ctx.arc(n.x, n.y, 8, 0, Math.PI*2);
      ctx.fillStyle = isSelected ? "#ffb020" : (isInPath ? "#1a73e8" : "#0b74da");
      ctx.fill();

      ctx.lineWidth = 2;
      ctx.strokeStyle = "#fff";
      ctx.stroke();

      ctx.fillStyle = "#0b0f1a";
      ctx.font = "600 13px Inter, Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "bottom";
      ctx.fillText(n.id, n.x, n.y - 12);
    });
  }

  draw();

  window.runDijkstra = () => {
    const s = startSel.value, e = endSel.value;
    if (!s || !e) { alert("Chọn điểm đi và điểm đến"); return; }
    const path = runDijkstraInternal(s, e);
    if (!path) { alert("Không tìm được đường"); shortestPath=[]; draw(); return; }
    shortestPath = path; animateShortestPath(); draw();
  };

});
