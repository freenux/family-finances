// 识别组件只接收用户框选的像素。候选值不会触发保存。
const assetOCR = (() => {
  const base = '/static/js/vendor/ocr/';
  function load() {
    if (window.Tesseract) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = base + 'tesseract.min.js';
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }
  const markup = `<details class="ocr"><summary>截图录入 · 仅本机识别</summary>
 <p>选择截图后拖动框选总金额。只替换一人的汇总余额，图片不会上传。</p>
 <label>填入成员<select id="recipient"><option value="0">Husband</option><option value="1">Wife</option></select></label>
 <label>选择截图<input id="picture" type="file" accept="image/png,image/jpeg,image/webp"></label>
 <div class="crop" hidden><canvas aria-label="拖动框选金额"></canvas>
 <button type="button" class="link" id="whole">选择整图</button>
 <button type="button" class="btn" id="recognize" disabled>识别选区</button></div>
 <p role="status"></p><div class="choices"></div>
 <div class="correction" hidden><label>核对季末金额（元）<input inputmode="decimal" id="correct"></label>
 <button type="button" class="btn primary" id="accept-number">确认填入</button></div>
 <button type="button" class="link" id="manual">取消识别，改为手填</button></details>`;
  function mount(panel, bank, impact) {
    const box = panel.querySelector('.ocr'),
      get = (s) => box.querySelector(s);
    const file = get('#picture'),
      canvas = get('canvas'),
      ctx = canvas.getContext('2d'),
      status = get('[role=status]'),
      choices = get('.choices'),
      correct = get('#correct'),
      run = get('#recognize');
    let image,
      selection,
      origin,
      worker,
      serial = 0,
      timer;
    function reset() {
      serial++;
      clearTimeout(timer);
      worker?.terminate();
      worker = null;
      choices.replaceChildren();
      correct.value = '';
      get('.correction').hidden = true;
      status.textContent = '';
      run.disabled = true;
    }
    function dispose() {
      reset();
      image?.close();
      image = selection = origin = null;
      canvas.width = canvas.height = 0;
      file.value = '';
      get('.crop').hidden = true;
    }
    box.ontoggle = () => {
      if (!box.open) dispose();
    };
    const target = () => panel.querySelector('[name=amount' + get('#recipient').value + ']');
    get('#manual').onclick = () => {
      dispose();
      box.open = false;
      target().focus();
    };
    file.onchange = async () => {
      const img = file.files[0];
      dispose();
      if (!img) return;
      const id = serial;
      try {
        if (!/^image\/(png|jpeg|webp)$/.test(img.type) || img.size > 12 * 1024 * 1024) throw Error();
        const bitmap = await createImageBitmap(img);
        if (id !== serial) {
          bitmap.close();
          return;
        }
        image = bitmap;
        if (image.width * image.height > 20000000) throw Error();
        canvas.width = image.width;
        canvas.height = image.height;
        ctx.drawImage(image, 0, 0);
        get('.crop').hidden = false;
        status.textContent = '拖动框选总金额，保留小数点。';
      } catch {
        if (id === serial) {
          dispose();
          status.textContent = '无法读取图片。请选择较小的 PNG、JPG 或 WebP 图片，或直接手填。';
        }
      }
    };
    function choose(x, y, w, h) {
      reset();
      ctx.drawImage(image, 0, 0);
      selection = { x, y, w, h };
      status.textContent = '拖动框选总金额，保留小数点。';
      ctx.fillStyle = 'rgba(16,25,55,.55)';
      ctx.beginPath();
      ctx.rect(0, 0, canvas.width, canvas.height);
      ctx.rect(x, y, w, h);
      ctx.fill('evenodd');
      ctx.strokeStyle = '#694fff';
      ctx.lineWidth = Math.max(2, canvas.width / 200);
      ctx.strokeRect(x, y, w, h);
      run.disabled = w < 8 || h < 8;
    }
    get('#whole').onclick = () => choose(0, 0, canvas.width, canvas.height);
    let bounds;
    function pos(e) {
      const b = bounds;
      return [
        Math.round(Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * canvas.width),
        Math.round(Math.max(0, Math.min(1, (e.clientY - b.top) / b.height)) * canvas.height),
      ];
    }
    canvas.onpointerdown = (e) => {
      canvas.setPointerCapture(e.pointerId);
      bounds = canvas.getBoundingClientRect();
      origin = pos(e);
    };
    canvas.onpointermove = (e) => {
      if (!origin) return;
      const [x, y] = pos(e),
        [a, b] = origin;
      choose(Math.min(x, a), Math.min(y, b), Math.abs(x - a), Math.abs(y - b));
    };
    canvas.onpointerup = (e) => {
      canvas.onpointermove(e);
      origin = null;
    };
    canvas.onpointercancel = () => {
      origin = null;
    };
    run.onclick = async () => {
      if (!image || !selection) return;
      reset();
      const id = serial;
      const failed = () => {
        if (id === serial) {
          reset();
          status.textContent = '本地识别不可用或未找到金额。请重新框选，或直接手填。';
          run.disabled = false;
        }
      };
      timer = setTimeout(failed, 25000);
      status.textContent = '正在本机识别…';
      try {
        await load();
        if (id !== serial) return;
        const w = await Tesseract.createWorker('eng', 1, {
          workerPath: base + 'worker.min.js',
          corePath: base + 'tesseract-core-lstm.js',
          langPath: base,
          workerBlobURL: false,
          cacheMethod: 'none',
          gzip: true,
          errorHandler: failed,
        });
        if (id !== serial) {
          w.terminate();
          return;
        }
        worker = w;
        await w.setParameters({ tessedit_char_whitelist: '0123456789.,-', tessedit_pageseg_mode: '6' });
        if (id !== serial) return;
        const crop = document.createElement('canvas'),
          r = selection;
        // 单行金额缩放到合适的字高，保留标点。大图限制识别分辨率。
        const scale = Math.min(3, 2000 / r.w, r.w / r.h > 2 ? 84 / r.h : Math.min(1, 1600 / r.h));
        crop.width = Math.max(1, Math.round(r.w * scale));
        crop.height = Math.max(1, Math.round(r.h * scale));
        crop.getContext('2d').imageSmoothingQuality = 'high';
        crop.getContext('2d').drawImage(image, r.x, r.y, r.w, r.h, 0, 0, crop.width, crop.height);
        const result = await w.recognize(crop);
        crop.width = crop.height = 0;
        if (id !== serial) return;
        reset();
        const matches = result.data.text.match(/[-\d,.]+/g) || [];
        for (const s of new Set(matches)) {
          if (!/^-?(?:\d{1,10}|\d{1,3}(?:,\d{3}){1,3})(?:\.\d{1,2})?$/.test(s)) continue;
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn';
          b.textContent = s;
          b.onclick = () => {
            correct.value = s.replaceAll(',', '');
            get('.correction').hidden = false;
            correct.focus();
          };
          choices.append(b);
        }
        run.disabled = false;
        status.textContent = choices.childElementCount
          ? '请核对框内数字和小数点，点选后可校正。'
          : '未找到有效金额，请重选或手填。';
      } catch {
        failed();
      }
    };
    get('#accept-number').onclick = () => {
      let s = correct.value.trim();
      if (!/^\d{1,10}(\.\d{1,2})?$/.test(s)) {
        status.textContent = '请输入非负金额，最多两位小数。';
        return;
      }
      let n = Number(s.split('.')[0]) * 100 + Number((s.split('.')[1] || '').padEnd(2, '0'));
      if (bank && bank.Owner === Number(get('#recipient').value)) n += impact.Returned - impact.Gain;
      if (n < 0 || n > 999999999999) {
        status.textContent = '折算后的计划前余额超出范围，请核对到期计划。';
        return;
      }
      const input = target();
      input.value = String(n)
        .padStart(3, '0')
        .replace(/(\d\d)$/, '.$1');
      input.dispatchEvent(new Event('input', { bubbles: true }));
      dispose();
      box.open = false;
      input.focus();
    };
    if (bank) get('p').append('请选季末余额，填入时将按到期计划反推计划前余额。');
    return dispose;
  }
  return { markup, mount };
})();
