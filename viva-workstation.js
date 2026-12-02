(() => {
  const station = document.querySelector('.workstation');
  if (!station) return;

  const find = selector => station.querySelector(selector);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = getComputedStyle(document.documentElement).getPropertyValue('--ease-out').trim();
  const status = find('.bench-status');
  const help = find('#disk-help');
  const power = find('.machine-power');
  const glass = find('.glass');
  const machine = glass.parentElement;
  const bench = find('.bench');
  const narrow = matchMedia('(max-width: 600px)');
  const system = find('.crt-system');
  const message = find('.crt-message');
  const programs = find('.crt-programs');
  const cursor = find('.crt-cursor');
  const enlarge = find('.enlarge-screen');
  const dialog = find('.enlarged-crt');
  const names = { cafe: 'VivacomPOS', policy: 'Takaful' };
  const disks = [...station.querySelectorAll('.disk')];
  const drives = [...station.querySelectorAll('.floppy-drive')].map((button, index) => ({
    button, name: index === 0 ? 'Upper' : 'Lower', disk: null
  }));
  const diskMotion = new Map();
  let selected = null;
  let activeDrive = null;
  let timer;

  function positionDisplay() {
    const running = station.dataset.phase === 'running';
    const expanded = narrow.matches && running;
    enlarge.hidden = !running || expanded || typeof dialog.showModal !== 'function';
    if (expanded && glass.parentElement !== bench) bench.append(glass);
    if (!expanded && glass.parentElement !== machine) {
      machine.insertBefore(glass, find('.machine-controls'));
    }
  }
  narrow.addEventListener('change', positionDisplay);

  function updateDrives() {
    for (const drive of drives) {
      const { button, disk, name } = drive;
      button.toggleAttribute('data-active', drive === activeDrive);
      if (disk) {
        button.dataset.program = disk.dataset.program;
        button.setAttribute('aria-label', `Eject ${names[disk.dataset.program]} from ${name.toLowerCase()} drive`);
      } else {
        delete button.dataset.program;
        button.setAttribute('aria-label', selected
          ? `Insert ${names[selected.dataset.program]} into ${name.toLowerCase()} drive`
          : `${name} floppy drive, empty`);
      }
    }
  }

  function showPhase(phase) {
    station.dataset.phase = phase;
    const disk = activeDrive?.disk;
    const program = disk?.dataset.program;
    const title = names[program];
    const running = phase === 'running';
    power.setAttribute('aria-pressed', String(phase !== 'off'));
    system.hidden = phase === 'off' || running;
    programs.hidden = !running;
    positionDisplay();
    cursor.hidden = !running || !mouseUsed;
    if (running && mouseUsed) requestMousePaint();
    help.textContent = running
      ? 'Drag the mouse to steer. Click a drive to eject.'
      : 'Drag a disk into either drive, or select a disk and then a drive.';
    for (const app of programs.children) app.hidden = !running || app.id !== program + '-screen';

    switch (phase) {
      case 'off':
        status.textContent = disk ? `Press power to boot ${title}.` : 'Press the red power button.';
        break;
      case 'booting':
        message.textContent = 'Checking memory and floppy drives…';
        status.textContent = 'Starting the workstation.';
        break;
      case 'ready':
        message.textContent = 'Insert a program disk.';
        status.textContent = 'Ready. Pick up a disk.';
        break;
      case 'reading':
        message.textContent = `Reading ${title}…`;
        status.textContent = `Loading ${title}.`;
        break;
      case 'running':
        status.textContent = `${title} is running.`;
        break;
    }
  }

  function startProgram(animate) {
    clearTimeout(timer);
    station.toggleAttribute('data-motion', animate);
    if (!activeDrive) {
      showPhase('ready');
    } else if (animate) {
      showPhase('reading');
      timer = setTimeout(() => showPhase('running'), 400);
    } else {
      showPhase('running');
    }
  }

  power.addEventListener('click', event => {
    const animate = !reduce.matches && event.detail > 0;
    clearTimeout(timer);
    if (station.dataset.phase !== 'off') {
      showPhase('off');
      return;
    }
    station.toggleAttribute('data-motion', animate);
    if (animate) {
      showPhase('booting');
      timer = setTimeout(() => startProgram(animate), 540);
    } else {
      startProgram(false);
    }
  });

  function selectDisk(disk) {
    selected = disk;
    for (const choice of disks) choice.setAttribute('aria-pressed', String(choice === selected));
    updateDrives();
  }

  const translate = (x, y) => `translate3d(${x}px, ${y}px, 0)`;

  function stopDiskMotion(disk) {
    const animation = diskMotion.get(disk);
    animation?.cancel();
    diskMotion.delete(disk);
  }

  function settleDisk(disk, frames, duration, onComplete = () => {}) {
    stopDiskMotion(disk);
    disk.style.removeProperty('transform');
    if (reduce.matches || !frames) {
      disk.removeAttribute('data-moving');
      onComplete();
      return;
    }
    disk.setAttribute('data-moving', '');
    const animation = disk.animate(frames, { duration, easing: ease });
    diskMotion.set(disk, animation);
    animation.onfinish = () => {
      diskMotion.delete(disk);
      disk.removeAttribute('data-moving');
      onComplete();
    };
  }

  function atSlot(disk, drive) {
    const home = disk.parentElement.getBoundingClientRect();
    const slot = drive.button.firstElementChild.getBoundingClientRect();
    return translate(slot.left + (slot.width - home.width) / 2 - home.left,
      slot.top + (slot.height - home.height) / 2 - home.top);
  }

  function insert(disk, drive, pose, animate) {
    const label = names[disk.dataset.program];
    selectDisk(null);
    drive.disk = disk;
    activeDrive = drive;
    disk.setAttribute('data-mounted', '');
    disk.setAttribute('aria-disabled', 'true');
    drive.button.toggleAttribute('data-inserting', animate);
    updateDrives();

    const slot = atSlot(disk, drive);
    settleDisk(disk, animate ? [
      { transform: pose || translate(0, 0), opacity: 1 },
      { transform: `${slot} perspective(160px) rotateX(76deg) scale(.96)`, opacity: 1, offset: .57 },
      { transform: `${slot} perspective(160px) rotateX(89deg) scale(.91)`, opacity: 0 }
    ] : null, 250, () => drive.button.removeAttribute('data-inserting'));

    if (station.dataset.phase === 'off') {
      status.textContent = `${label} inserted. Press the red power button.`;
    } else if (station.dataset.phase !== 'booting') {
      startProgram(animate);
    }
  }

  function eject(drive, animate) {
    const { disk } = drive;
    const slot = atSlot(disk, drive);
    const label = names[disk.dataset.program];
    drive.disk = null;
    drive.button.removeAttribute('data-inserting');
    disk.removeAttribute('data-mounted');
    disk.removeAttribute('aria-disabled');
    const wasActive = activeDrive === drive;
    if (wasActive) activeDrive = drives.find(candidate => candidate.disk) || null;
    updateDrives();
    settleDisk(disk, animate ? [
      { transform: `${slot} perspective(160px) rotateX(82deg)`, opacity: 1 },
      { transform: `${slot} perspective(160px) rotateX(62deg)`, opacity: 1, offset: .19 },
      { transform: translate(0, 0), opacity: 1 }
    ] : null, 230);

    if (wasActive && station.dataset.phase !== 'off' && station.dataset.phase !== 'booting') {
      startProgram(animate);
    }
    if (station.dataset.phase !== 'reading' && station.dataset.phase !== 'booting') {
      status.textContent = activeDrive && station.dataset.phase === 'running'
        ? `${label} ejected. ${names[activeDrive.disk.dataset.program]} is running.`
        : `${label} ejected.`;
    }
  }

  for (const drive of drives) drive.button.addEventListener('click', event => {
    const animate = !reduce.matches && event.detail > 0;
    if (selected && !drive.disk) {
      insert(selected, drive, null, animate);
    } else if (selected && drive.disk) {
      status.textContent = 'That drive is full. Choose the other drive or deselect the disk to eject.';
    } else if (drive.disk) {
      eject(drive, animate);
    } else {
      status.textContent = 'Pick up a disk and bring it to this drive.';
    }
  });

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function makeDraggable(element, { canStart = () => true, start, move, finish, threshold = 5 }) {
    let pointer = null;
    let dragged = false;

    element.addEventListener('pointerdown', event => {
      if (pointer || event.button !== 0 || !event.isPrimary || !canStart()) return;
      pointer = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, origin: start() };
      dragged = false;
      element.setPointerCapture(event.pointerId);
    });

    function track(event) {
      const x = event.clientX - pointer.x;
      const y = event.clientY - pointer.y;
      if (!pointer.moved && Math.hypot(x, y) < threshold) return;
      pointer.moved = true;
      move(pointer.origin, x, y, event);
    }

    element.addEventListener('pointermove', event => {
      if (event.pointerId === pointer?.id) track(event);
    });

    function release(cancelled, event) {
      if (!pointer || (event && event.pointerId !== pointer.id)) return;
      if (!cancelled) track(event);
      const { id, moved, origin } = pointer;
      pointer = null;
      dragged = moved || cancelled;
      finish(origin, moved, cancelled);
      if (element.hasPointerCapture(id)) element.releasePointerCapture(id);
    }

    element.addEventListener('pointerup', event => release(false, event));
    element.addEventListener('pointercancel', event => release(true, event));
    element.addEventListener('lostpointercapture', event => release(true, event));
    element.addEventListener('click', event => {
      if (event.detail > 0 && dragged) {
        dragged = false;
        event.stopImmediatePropagation();
      }
    }, true);
    return () => release(true);
  }

  const cancelDiskDrags = [];
  for (const disk of disks) {
    let hoveredDrive = null;
    cancelDiskDrags.push(makeDraggable(disk, {
      canStart: () => !disk.hasAttribute('data-mounted'),
      start() {
        const face = disk.getBoundingClientRect();
        const home = disk.parentElement.getBoundingClientRect();
        const x = face.x - home.x;
        const y = face.y - home.y;
        stopDiskMotion(disk);
        disk.style.transform = translate(x, y);
        return { x, y, home };
      },
      move(origin, x, y, event) {
        disk.setAttribute('data-dragging', '');
        disk.setAttribute('data-moving', '');
        disk.style.transform = translate(origin.x + x, origin.y + y);
        const centerX = origin.home.x + origin.home.width / 2 + origin.x + x;
        const centerY = origin.home.y + origin.home.height / 2 + origin.y + y;
        const withinDrive = (rect, x, y) => x >= rect.left - 3 && x <= rect.right + 3 &&
          y >= rect.top - 2 && y <= rect.bottom + 2;
        const targets = drives.map(drive => [drive, drive.button.getBoundingClientRect()]);
        hoveredDrive = (targets.find(([, rect]) => withinDrive(rect, event.clientX, event.clientY)) ||
          targets.find(([, rect]) => withinDrive(rect, centerX, centerY)))?.[0];
        for (const drive of drives) {
          if (drive === hoveredDrive) drive.button.dataset.drop = drive.disk ? 'full' : 'insert';
          else delete drive.button.dataset.drop;
        }
      },
      finish(origin, moved, cancelled) {
        disk.removeAttribute('data-dragging');
        for (const drive of drives) delete drive.button.dataset.drop;
        const pose = disk.style.transform;
        const target = hoveredDrive;
        hoveredDrive = null;
        if (!cancelled && moved && target && !target.disk) {
          insert(disk, target, pose, !reduce.matches);
        } else {
          settleDisk(disk, moved || origin.x || origin.y ? [{ transform: pose }, { transform: translate(0, 0) }] : null, 220);
          if (!cancelled && moved && target?.disk) status.textContent = 'That drive is full. Try the other drive.';
        }
      }
    }));

    disk.addEventListener('click', event => {
      if (disk.hasAttribute('data-mounted')) {
        status.textContent = `Use the ${drives.find(drive => drive.disk === disk).name.toLowerCase()} drive to eject this disk.`;
        return;
      }
      selectDisk(selected === disk ? null : disk);
      if (selected) {
        const empty = drives.find(drive => !drive.disk);
        status.textContent = empty ? 'Now choose an empty drive.' : 'Both drives are full.';
        if (event.detail === 0) empty?.button.focus({ preventScroll: true });
      } else if (station.dataset.phase === 'running') {
        status.textContent = `${names[activeDrive.disk.dataset.program]} is running.`;
      } else {
        status.textContent = station.dataset.phase === 'off' ? 'Press the red power button.' : 'Ready. Pick up a disk.';
      }
    });
  }

  station.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !dialog.open) {
      for (const cancel of cancelDiskDrags) cancel();
      if (selected) {
        selectDisk(null);
        status.textContent = 'Disk selection cleared.';
      }
    }
  });

  const computer = find('.computer');
  const pad = find('.mouse-pad');
  const mouse = find('.bench-mouse');
  const cord = find('.mouse-cord');
  const context = cord.getContext('2d');
  let mouseX = .49;
  let mouseY = .38;
  let cableX = mouseX;
  let cableY = mouseY;
  let mouseUsed = false;
  let mouseFrame = 0;
  let lastFrame = 0;
  let mat;

  function cursorPosition() {
    return [
      3 + mouseX * (glass.clientWidth - 8),
      3 + mouseY * (glass.clientHeight - 8)
    ];
  }

  function paintMouse(time) {
    mouseFrame = 0;
    const { width, height, left, top, travelX, travelY, mouseWidth, mouseHeight, ratio } = mat;
    const x = left + travelX * mouseX;
    const y = top + travelY * mouseY;
    mouse.style.transform = translate(x, y);
    if (mouseUsed && station.dataset.phase === 'running') {
      cursor.hidden = false;
      cursor.style.transform = translate(...cursorPosition());
    }

    const elapsed = clamp(time - lastFrame, 8, 40);
    lastFrame = time;
    const drag = reduce.matches ? 1 : 1 - Math.exp(-elapsed / 56);
    cableX += (mouseX - cableX) * drag;
    cableY += (mouseY - cableY) * drag;
    if (context) {
      const startX = width * .946;
      const startY = width * .444;
      const endX = x + mouseWidth * .11;
      const endY = y + mouseHeight * .24;
      const turnX = width * .996;
      const turnY = startY + (endY - startY) * .49;
      const curveX = endX - width * (.075 + .05 * (1 - cableX));
      const curveY = endY - width * (.011 + .024 * cableY);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      context.clearRect(0, 0, width, height);
      context.lineCap = 'round';
      context.beginPath();
      context.moveTo(startX, startY);
      context.bezierCurveTo(turnX, startY + width * .012, turnX, turnY, endX + width * .044, turnY + width * .015);
      context.bezierCurveTo(curveX, curveY - width * .016, curveX, curveY, endX, endY);
      const weight = Math.max(1.35, width * .0062);
      context.lineWidth = weight + 1.4;
      context.strokeStyle = '#493d2f';
      context.stroke();
      context.lineWidth = weight;
      context.strokeStyle = '#c2a880';
      context.stroke();
      context.lineWidth = weight * .38;
      context.strokeStyle = '#dec6a0';
      context.stroke();
    }
    if (Math.abs(mouseX - cableX) + Math.abs(mouseY - cableY) > .003) requestMousePaint();
  }

  function requestMousePaint() {
    if (!mouseFrame) mouseFrame = requestAnimationFrame(paintMouse);
  }

  function measureMouse() {
    const width = computer.clientWidth;
    const height = computer.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const mouseWidth = mouse.offsetWidth;
    const mouseHeight = mouse.offsetHeight;
    const margin = Math.max(3, width * .009);
    mat = {
      width, height, mouseWidth, mouseHeight, ratio,
      left: pad.offsetLeft + margin,
      top: pad.offsetTop + margin,
      travelX: Math.max(1, pad.clientWidth - mouseWidth - 2 * margin),
      travelY: Math.max(1, pad.clientHeight - mouseHeight - 2 * margin)
    };
    cord.width = Math.round(width * ratio);
    cord.height = Math.round(height * ratio);
    requestMousePaint();
  }

  function moveMouse(x, y) {
    mouseX = clamp(x, 0, 1);
    mouseY = clamp(y, 0, 1);
    mouseUsed = true;
    requestMousePaint();
  }

  makeDraggable(mouse, {
    start: () => ({ x: mouseX, y: mouseY }),
    move(origin, x, y) {
      mouse.setAttribute('data-dragging', '');
      moveMouse(origin.x + x / mat.travelX, origin.y + y / mat.travelY);
    },
    finish() { mouse.removeAttribute('data-dragging'); },
    threshold: 3
  });

  mouse.addEventListener('click', () => {
    if (station.dataset.phase !== 'running') return;
    moveMouse(mouseX, mouseY);
    const screen = glass.getBoundingClientRect();
    const [x, y] = cursorPosition();
    const target = document.elementFromPoint(screen.left + x, screen.top + y)?.closest('a, button');
    if (target && glass.contains(target)) target.click();
  });

  mouse.addEventListener('keydown', event => {
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const delta = directions[event.key];
    if (!delta) return;
    event.preventDefault();
    moveMouse(mouseX + delta[0] * .045, mouseY + delta[1] * .045);
  });

  mouse.addEventListener('wheel', event => {
    const body = find('.crt-app:not([hidden]) .crt-app-body');
    if (!body || body.scrollHeight <= body.clientHeight) return;
    event.preventDefault();
    body.scrollBy(0, event.deltaY * (event.deltaMode === 1 ? 16 : 1));
  }, { passive: false });

  glass.addEventListener('pointerdown', () => {
    mouseUsed = false;
    cursor.hidden = true;
  });

  enlarge.addEventListener('click', () => {
    dialog.append(programs);
    dialog.showModal();
  });
  dialog.addEventListener('close', () => {
    glass.insertBefore(programs, cursor);
    const returnTo = enlarge.hidden ? power : enlarge;
    returnTo.focus({ preventScroll: true });
  });

  reduce.addEventListener('change', () => {
    if (!reduce.matches) return;
    for (const animation of diskMotion.values()) animation.finish();
    if (station.dataset.phase === 'booting' || station.dataset.phase === 'reading') startProgram(false);
    requestMousePaint();
  });

  const formatPrice = new Intl.NumberFormat('en-KE');
  const price = amount => 'KES ' + formatPrice.format(amount);
  const orders = [
    { table: 'Table 04', items: [[2, 'House coffee', 350], [1, 'Spiced chips', 450]], paid: false },
    { table: 'Table 08', items: [[1, 'Ginger tea', 260], [2, 'Samosas', 260]], paid: false },
    { table: 'Table 12', items: [[2, 'Tamarind soda', 320], [1, 'Plantain bowl', 850]], paid: false }
  ];
  const orderButtons = [...station.querySelectorAll('[data-order]')];
  const add = find('#demo-add-item');
  const pay = find('#demo-pay');
  let orderIndex = 0;

  function renderOrder() {
    const order = orders[orderIndex];
    const paid = orders.filter(record => record.paid).length;
    find('#demo-order-title').textContent = order.table;
    find('#demo-order-state').textContent = order.paid ? 'Paid' : 'Open';
    find('#demo-order-count').textContent = paid ? `${orders.length - paid} open / ${paid} paid` : `${orders.length} open`;
    find('#demo-order-items').replaceChildren(...order.items.map(([quantity, label]) => {
      const item = document.createElement('li');
      item.textContent = `${quantity} × ${label}`;
      return item;
    }));
    find('#demo-order-total').textContent = price(order.items.reduce((total, [quantity, , unit]) => total + quantity * unit, 0));
    pay.textContent = order.paid ? 'Reopen bill' : 'Settle bill';
    add.disabled = order.paid;
    orderButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === orderIndex)));
  }

  for (const button of orderButtons) button.addEventListener('click', () => {
    orderIndex = Number(button.dataset.order);
    renderOrder();
  });
  add.addEventListener('click', () => {
    const { items } = orders[orderIndex];
    const coffee = items.find(([, label]) => label === 'House coffee');
    if (coffee) coffee[0] += 1;
    else items.push([1, 'House coffee', 350]);
    renderOrder();
  });
  pay.addEventListener('click', () => {
    orders[orderIndex].paid = !orders[orderIndex].paid;
    renderOrder();
  });

  const policies = [
    { cover: 'Motor', due: '14 April', premium: 18500, state: 'To review' },
    { cover: 'Property', due: '18 April', premium: 32750, state: 'Pending' },
    { cover: 'Travel', due: '23 April', premium: 6400, state: 'To review' }
  ];
  const policyButtons = [...station.querySelectorAll('[data-policy]')];
  const renew = find('#demo-renew');
  let policyIndex = 0;

  function renderPolicy() {
    const policy = policies[policyIndex];
    const prepared = policies.filter(record => record.prepared).length;
    find('#demo-policy-title').textContent = policy.cover;
    find('#demo-policy-state').textContent = policy.prepared ? 'Prepared' : policy.state;
    find('#demo-policy-due').textContent = policy.due;
    find('#demo-policy-premium').textContent = price(policy.premium);
    find('#demo-policy-count').textContent = prepared ? `${policies.length - prepared} due / ${prepared} prepared` : `${policies.length} due`;
    renew.textContent = policy.prepared ? 'Undo preparation' : 'Prepare renewal';
    policyButtons.forEach((button, index) => button.setAttribute('aria-pressed', String(index === policyIndex)));
  }

  for (const button of policyButtons) button.addEventListener('click', () => {
    policyIndex = Number(button.dataset.policy);
    renderPolicy();
  });
  renew.addEventListener('click', () => {
    policies[policyIndex].prepared = !policies[policyIndex].prepared;
    renderPolicy();
  });

  renderOrder();
  renderPolicy();
  find('.machine-controls').hidden = false;
  find('.disk-shelf').hidden = false;
  mouse.hidden = false;
  measureMouse();
  new ResizeObserver(measureMouse).observe(computer);
})();
