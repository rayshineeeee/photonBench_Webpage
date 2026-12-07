const element = id => document.getElementById(id);

const state = {
  experiments: [],
  experiment: null,
  scene: null,
  mode: "side",
  group: "",
};

function node(tag, className, text) {
  const item = document.createElement(tag);
  if (className) item.className = className;
  if (text) item.textContent = text;
  return item;
}

function button(text, className, onClick) {
  const item = node("button", className, text);
  item.type = "button";
  item.addEventListener("click", onClick);
  return item;
}

function pressed(item, active) {
  item.setAttribute("aria-pressed", String(active));
}

function image(frame, lazy = false) {
  const img = node("img");
  img.src = frame.src;
  img.alt = frame.title;
  if (lazy) img.loading = "lazy";
  return img;
}

function showImage(frame) {
  const dialog = element("lightbox");
  element("lightbox-title").textContent = frame.title;
  element("lightbox-detail").textContent = [frame.detail, frame.error].filter(Boolean).join(" · ");
  element("lightbox-image").src = frame.src;
  element("lightbox-image").alt = frame.title;
  element("lightbox-original").href = frame.src;
  const prompt = frame.prompt || frame.taskPrompt;
  dialog.toggleAttribute("data-model", Boolean(prompt));
  element("lightbox-prompt").hidden = !prompt;
  element("lightbox-prompt-title").textContent = frame.prompt ? "Recorded model prompt" : "Task prompt";
  element("lightbox-prompt-text").textContent = prompt || "";
  dialog.showModal();
}

function imageButton(frame, className, lazy = false) {
  const item = button("", className, () => showImage(frame));
  item.setAttribute("aria-label", `Open ${frame.title} image`);
  item.append(image(frame, lazy));
  return item;
}

function renderExperiments() {
  element("experiments").replaceChildren(...state.experiments.map(experiment => {
    const item = button("", "experiment-button", () => select(experiment, experiment.scenes[0]));
    item.dataset.experiment = experiment.id;
    item.append(node("span", "", experiment.title),
                node("span", "experiment-count", String(experiment.scenes.length)));
    return item;
  }));
}

function renderSceneList() {
  element("scenes").replaceChildren(...state.experiment.scenes.map(scene => {
    const item = button("", "scene-button", () => select(state.experiment, scene));
    item.dataset.scene = scene.id;
    const thumbnail = image(scene.frames.at(-1), true);
    thumbnail.alt = "";
    item.append(thumbnail, node("span", "", scene.title));
    return item;
  }));
}

function highlight(container, active) {
  for (const item of container.children) pressed(item, item === active);
  const bounds = container.getBoundingClientRect();
  const button = active.getBoundingClientRect();
  if (button.left < bounds.left) container.scrollLeft += button.left - bounds.left - 4;
  if (button.right > bounds.right) container.scrollLeft += button.right - bounds.right + 4;
}

function renderSelection() {
  const index = state.experiment.scenes.indexOf(state.scene);
  element("scene-position").textContent = `${index + 1} / ${state.experiment.scenes.length}`;
  element("previous").disabled = index === 0;
  element("next").disabled = index === state.experiment.scenes.length - 1;

  const experiments = element("experiments");
  const scenes = element("scenes");
  highlight(experiments, [...experiments.children].find(item => item.dataset.experiment === state.experiment.id));
  highlight(scenes, [...scenes.children].find(item => item.dataset.scene === state.scene.id));
}

function renderSideBySide() {
  const grid = node("div", "render-grid");
  grid.dataset.count = String(state.scene.frames.length);
  grid.style.setProperty("--columns", state.scene.frames.length);
  for (const frame of state.scene.frames) {
    const figure = node("figure", "render-tile");
    const caption = node("figcaption", "render-caption");
    caption.append(node("strong", "", frame.title), node("span", "", frame.detail));
    figure.append(imageButton(frame, "render-image"), caption);
    grid.append(figure);
  }
  return grid;
}

function frameSelect(label, index, onChange) {
  const field = node("label", "");
  field.append(node("span", "", label));
  const select = node("select");
  select.setAttribute("aria-label", label + " image");
  for (const [position, frame] of state.scene.frames.entries()) {
    const option = new Option(frame.title, position);
    option.selected = position === index;
    select.add(option);
  }
  select.addEventListener("change", () => onChange(state.scene.frames[Number(select.value)]));
  field.append(select);
  return field;
}

function renderWipe() {
  const frames = state.scene.frames;
  const inputIndex = frames.findIndex(frame => frame.title === state.group);
  const leftIndex = inputIndex >= 0 ? inputIndex : frames.length - 2;
  const left = image(frames[leftIndex]);
  const right = image(frames.at(-1));
  left.className = "wipe-left";
  const updateImage = (img, frame) => {
    img.src = frame.src;
    img.alt = frame.title;
  };

  const wrap = node("div", "wipe-wrap");
  const controls = node("div", "wipe-controls");
  controls.append(frameSelect("Left", leftIndex, frame => updateImage(left, frame)),
                  frameSelect("Right", frames.length - 1, frame => updateImage(right, frame)));

  const stage = node("div", "wipe");
  const indicator = node("span", "wipe-line");
  const handle = node("span", "wipe-handle", "↔");
  indicator.setAttribute("aria-hidden", "true");
  handle.setAttribute("aria-hidden", "true");

  const slider = node("input");
  slider.type = "range";
  slider.min = "0";
  slider.max = "100";
  slider.value = "50";
  slider.setAttribute("aria-label", "Comparison divider");
  const moveDivider = () => {
    stage.style.setProperty("--wipe", slider.value + "%");
    slider.setAttribute("aria-valuetext", `${slider.value}% left image visible`);
  };
  slider.addEventListener("input", moveDivider);
  moveDivider();
  stage.append(right, left, indicator, handle, slider);
  wrap.append(controls, stage);
  return wrap;
}

function renderViewer() {
  pressed(element("side-mode"), state.mode === "side");
  pressed(element("wipe-mode"), state.mode === "wipe");
  element("viewer").replaceChildren(state.mode === "side" ? renderSideBySide() : renderWipe());
}

function renderPrompt(group) {
  const known = state.scene.prompts;
  const actual = new Map();
  for (const frame of group?.images || []) {
    if (frame.prompt && !actual.has(frame.prompt)) actual.set(frame.prompt, frame.title);
  }

  const variants = [...actual].map(([text, editor]) => ({
    name: known.find(prompt => prompt.text === text)?.name || editor,
    text,
    recorded: true,
  }));
  if (!actual.size || known.length > 1) {
    variants.push(...known.filter(prompt => !actual.has(prompt.text)));
  }

  const panel = element("prompt");
  const choices = element("prompt-choices");
  panel.hidden = !variants.length;
  choices.hidden = variants.length < 2;
  const selectPrompt = index => {
    const variant = variants[index];
    element("prompt-title").textContent = variant.recorded ? "Model prompt" : "Task prompt";
    element("prompt-text").textContent = variant.text;
    [...choices.children].forEach((item, position) => pressed(item, position === index));
  };
  choices.replaceChildren(...variants.map((variant, index) =>
    button(variant.name, "", () => selectPrompt(index))
  ));
  if (variants.length) selectPrompt(0);
}

function renderOutputCards() {
  const groups = element("groups");
  for (const item of groups.children) pressed(item, item.textContent === state.group);

  const group = state.scene.groups.find(group => group.name === state.group);
  renderPrompt(group);
  const description = element("output-description");
  description.textContent = group?.images.some(frame => frame.detail)
    ? "Receiver error reduction relative to copying the input."
    : "";
  if (!group) {
    element("outputs").replaceChildren(node("p", "empty-outputs", "No saved model outputs for this scene."));
    return;
  }

  element("outputs").replaceChildren(...group.images.map(frame => {
    const figure = node("figure", "output-card");
    const caption = node("figcaption", "output-caption");
    caption.append(node("strong", "", frame.title));
    if (frame.detail) caption.append(node("p", "", frame.detail));
    if (frame.error) caption.append(node("p", "", frame.error));
    const output = frame.prompt ? frame : { ...frame, taskPrompt: state.scene.prompts[0]?.text };
    figure.append(imageButton(output, "output-image", true), caption);
    return figure;
  }));
}

function renderOutputGroups() {
  const groups = element("groups");
  groups.hidden = state.scene.groups.length < 2;
  groups.replaceChildren(...state.scene.groups.map(group => button(group.name, "", () => {
    state.group = group.name;
    renderOutputCards();
  })));
  renderOutputCards();
}

function select(experiment, scene, recordLocation = true, requestedGroup = null) {
  const newExperiment = state.experiment !== experiment;
  const newScene = state.scene !== scene;
  if (!newExperiment && !newScene && requestedGroup === null) return;

  state.experiment = experiment;
  state.scene = scene;
  const available = scene.groups.map(group => group.name);
  if (available.includes(requestedGroup)) {
    state.group = requestedGroup;
  } else if (newExperiment || !available.includes(state.group)) {
    state.group = available.includes("Diffuse 1") ? "Diffuse 1" : available[0] || "";
  }
  if (recordLocation) {
    const url = new URL(location.href);
    url.searchParams.set("experiment", experiment.id);
    url.searchParams.set("scene", scene.id);
    url.searchParams.delete("group");
    history.pushState(null, "", url);
  }

  element("experiment-title").textContent = experiment.title;
  element("experiment-description").textContent = experiment.description;
  if (newExperiment) renderSceneList();
  renderSelection();
  renderViewer();
  element("scene-notes").hidden = !scene.maps;
  if (scene.maps) element("maps").href = scene.maps;
  renderOutputGroups();
}

function syncLocation() {
  const url = new URL(location.href);
  const experimentId = url.searchParams.get("experiment");
  const sceneId = url.searchParams.get("scene");
  const experiment = state.experiments.find(item => item.id === experimentId) || state.experiments[0];
  const scene = experiment.scenes.find(item => item.id === sceneId) || experiment.scenes[0];
  if ((experimentId !== null && experiment.id !== experimentId) || (sceneId !== null && scene.id !== sceneId)) {
    url.searchParams.set("experiment", experiment.id);
    url.searchParams.set("scene", scene.id);
    history.replaceState(null, "", url);
  }
  select(experiment, scene, false, url.searchParams.get("group"));
}

function step(direction) {
  const scenes = state.experiment.scenes;
  const target = scenes[scenes.indexOf(state.scene) + direction];
  if (target) select(state.experiment, target);
}

element("previous").addEventListener("click", () => step(-1));
element("next").addEventListener("click", () => step(1));
element("side-mode").addEventListener("click", () => {
  if (state.mode !== "side") {
    state.mode = "side";
    renderViewer();
  }
});
element("wipe-mode").addEventListener("click", () => {
  if (state.mode !== "wipe") {
    state.mode = "wipe";
    renderViewer();
  }
});

async function loadGallery() {
  const response = await fetch("catalog.json");
  if (!response.ok) throw new Error("Gallery request failed");
  const catalog = await response.json();
  state.experiments = catalog.experiments;
  if (!state.experiments.length) {
    element("status").textContent = "No rendered experiments were found.";
    return;
  }
  const scenes = state.experiments.reduce((count, experiment) => count + experiment.scenes.length, 0);
  element("archive-count").textContent = `${state.experiments.length} experiments · ${scenes} rendered cases`;
  element("archive-count").hidden = false;
  element("workspace").hidden = false;
  element("status").hidden = true;
  renderExperiments();
  syncLocation();
  window.addEventListener("popstate", syncLocation);
}

loadGallery().catch(error => {
  console.error(error);
  element("workspace").hidden = true;
  element("status").hidden = false;
  element("status").textContent = "The gallery could not load. Reload to try again.";
});
