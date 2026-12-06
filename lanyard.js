(() => {
  const stage = document.querySelector(".hero-visual");
  const hanger = stage.querySelector(".lanyard-hanger");
  const badge = stage.querySelector(".id-badge");
  const svg = stage.querySelector(".lanyard-strap");
  const strap = svg.querySelector("#strap-path");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const stepTime = 1 / 120;
  const segments = 7;
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));

  let width, height, bodyLength, joint, tip, strands, particles, links;
  let grip = null;
  let visible = true;
  let frame = 0;
  let lastTime = 0;
  let remainder = 0;
  let quietTime = 0;

  function point(x, y, inverseMass) {
    return { x, y, oldX: x, oldY: y, inverseMass };
  }

  function layout() {
    if (grip) release();
    width = stage.clientWidth;
    height = stage.clientHeight;
    const cardWidth = badge.offsetWidth;
    const cardHeight = hanger.offsetHeight;
    const centre = width / 2;
    const restY = Math.max(58, Math.min(height - cardHeight - 12, height * .58 - cardHeight / 2));
    bodyLength = cardHeight * .74;
    joint = point(centre, restY, .35);
    tip = point(centre, restY + bodyLength, .4);
    particles = [joint, tip];
    links = [[joint, tip, bodyLength]];
    strands = [-1, 1].map(side => {
      const anchorX = centre + side * Math.min(width * .26, cardWidth * .51);
      const strand = [point(anchorX, -8, 0)];
      for (let i = 1; i <= segments; i++) {
        const t = i / segments;
        const node = i === segments ? joint : point(anchorX + (centre - anchorX) * t, -8 + (restY + 8) * t, 1);
        if (node !== joint) particles.push(node);
        const previous = strand[i - 1];
        links.push([previous, node, Math.hypot(node.x - previous.x, node.y - previous.y)]);
        strand.push(node);
      }
      return strand;
    });
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    stage.classList.add("is-ready");
    draw();
  }

  // Fixed-length links transfer the badge's weight through both sides of the strap.
  function constrain(a, b, length) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distance = Math.hypot(dx, dy) || .001;
    const correction = (distance - length) / (distance * (a.inverseMass + b.inverseMass));
    a.x += dx * correction * a.inverseMass;
    a.y += dy * correction * a.inverseMass;
    b.x -= dx * correction * b.inverseMass;
    b.y -= dy * correction * b.inverseMass;
  }

  // Hold the actual spot grabbed on the rigid badge. An off-centre pull produces torque.
  function pull() {
    const dx = tip.x - joint.x;
    const dy = tip.y - joint.y;
    const { along, across, x, y } = grip;
    const errorX = x - (joint.x + along * dx + across * dy);
    const errorY = y - (joint.y + along * dy - across * dx);
    const near = 1 - along;
    const weight = joint.inverseMass * (near * near + across * across)
      + tip.inverseMass * (along * along + across * across);
    const force = .24 / weight;
    joint.x += force * joint.inverseMass * (near * errorX + across * errorY);
    joint.y += force * joint.inverseMass * (near * errorY - across * errorX);
    tip.x += force * tip.inverseMass * (along * errorX - across * errorY);
    tip.y += force * tip.inverseMass * (along * errorY + across * errorX);
  }

  function step() {
    for (const p of particles) {
      const vx = (p.x - p.oldX) * .989;
      const vy = (p.y - p.oldY) * .989;
      p.oldX = p.x;
      p.oldY = p.y;
      p.x += vx;
      p.y += vy + 1900 * stepTime * stepTime;
    }
    for (let pass = 0; pass < 16; pass++) {
      if (grip) pull();
      for (const [a, b, length] of links) constrain(a, b, length);
    }
    const settled = particles.every(p => Math.abs(p.x - p.oldX) + Math.abs(p.y - p.oldY) < .035);
    quietTime = settled ? quietTime + stepTime : 0;
  }

  function draw() {
    const paths = strands.map(nodes => {
      let path = `M ${nodes[0].x} ${nodes[0].y}`;
      for (let i = 1; i < nodes.length - 1; i++) {
        const a = nodes[i], b = nodes[i + 1];
        path += ` Q ${a.x.toFixed(2)} ${a.y.toFixed(2)} ${((a.x + b.x) / 2).toFixed(2)} ${((a.y + b.y) / 2).toFixed(2)}`;
      }
      return path + ` L ${joint.x.toFixed(2)} ${joint.y.toFixed(2)}`;
    });
    strap.setAttribute("d", paths.join(" "));
    hanger.style.setProperty("--joint-x", joint.x.toFixed(2) + "px");
    hanger.style.setProperty("--joint-y", joint.y.toFixed(2) + "px");
    hanger.style.setProperty("--turn", Math.atan2(joint.x - tip.x, tip.y - joint.y) + "rad");
  }

  function tick(time) {
    frame = 0;
    if (document.hidden || !visible || (motion.matches && !grip)) return;
    remainder += Math.min((time - lastTime) / 1000, .05);
    lastTime = time;
    while (remainder >= stepTime) {
      step();
      remainder -= stepTime;
    }
    draw();
    if (grip || quietTime < .3) frame = requestAnimationFrame(tick);
  }

  function wake() {
    quietTime = 0;
    if (frame || !visible || document.hidden) return;
    lastTime = performance.now();
    remainder = 0;
    frame = requestAnimationFrame(tick);
  }

  function localPoint(event) {
    const rect = stage.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  badge.addEventListener("pointerdown", event => {
    if (grip || event.button !== 0 || !event.isPrimary) return;
    const { x, y } = localPoint(event);
    const angle = Math.atan2(tip.x - joint.x, tip.y - joint.y);
    const dx = x - joint.x, dy = y - joint.y;
    grip = {
      id: event.pointerId, x, y,
      along: (dx * Math.sin(angle) + dy * Math.cos(angle)) / bodyLength,
      across: (dx * Math.cos(angle) - dy * Math.sin(angle)) / bodyLength
    };
    badge.setPointerCapture(event.pointerId);
    wake();
  });
  badge.addEventListener("pointermove", event => {
    if (grip?.id !== event.pointerId) return;
    const { x, y } = localPoint(event);
    const inset = badge.offsetWidth / 2;
    grip.x = clamp(x, inset, width - inset);
    grip.y = clamp(y, 32, height - 12);
  });

  function release(event) {
    if (!grip || (event?.pointerId !== undefined && event.pointerId !== grip.id)) return;
    const id = grip.id;
    grip = null;
    if (badge.hasPointerCapture(id)) badge.releasePointerCapture(id);
    if (motion.matches) layout();
    else wake();
  }
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"]) badge.addEventListener(name, release);
  window.addEventListener("blur", release);

  function nudge(direction) {
    if (motion.matches || grip) return;
    tip.oldX -= direction * badge.offsetWidth * .02;
    wake();
  }
  badge.addEventListener("click", event => { if (event.detail === 0) nudge(1); });
  badge.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    if (!event.repeat) nudge(event.key === "ArrowLeft" ? -1 : 1);
  });

  layout();
  let previousSize = [width, height, hanger.offsetHeight].join(",");
  const resize = new ResizeObserver(() => {
    const size = [stage.clientWidth, stage.clientHeight, hanger.offsetHeight].join(",");
    if (size !== previousSize) { previousSize = size; layout(); }
  });
  resize.observe(stage);
  resize.observe(hanger);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) release();
    else wake();
  }).observe(stage);
  document.addEventListener("visibilitychange", () => { if (document.hidden) release(); else wake(); });
  motion.addEventListener("change", layout);
  if (!motion.matches) {
    tip.oldX -= badge.offsetWidth * .009;
    wake();
  }
})();
