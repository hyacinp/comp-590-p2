console.clear();

// ----------------------------------------------
// Axis data (do not modify)
// ----------------------------------------------

let A = [
  [0.0, 0.0, 0.0],
  [1.0, 0.0, 0.0],
  [0.0, 0.0, 0.0],
  [0.0, 1.0, 0.0],
  [0.0, 0.0, 0.0],
  [0.0, 0.0, 1.0],
];

// ----------------------------------------------
// end axis data
// ----------------------------------------------

// ----------------------------------------------
// Simuation control (do not modify)
// ----------------------------------------------

let xang = 0;
let yang = 0;
let zang = 0;
let rot = 0;
let axisRotation = null;
let rot_inc = 10;

function startRotation(rotationFunc) {
  if (axisRotation !== null) clearInterval(axisRotation);
  axisRotation = setInterval(rotationFunc, 100);
}

function stopRotation() {
  clearInterval(axisRotation);
  axisRotation = null;
}

document.addEventListener("mouseup", stopRotation);

document.addEventListener("mousedown", function (event) {
  switch (event.target.id) {
    case "pitch-up":
      startRotation(() => {
        xang = (xang + rot_inc) % 360;
      });
      break;
    case "pitch-down":
      startRotation(() => {
        xang = (xang - rot_inc) % 360;
      });
      break;
    case "roll-left":
      startRotation(() => {
        zang = (zang - rot_inc) % 360;
      });
      break;
    case "roll-right":
      startRotation(() => {
        zang = (zang + rot_inc) % 360;
      });
      break;
    case "yaw-left":
      startRotation(() => {
        yang = (yang - rot_inc) % 360;
      });
      break;
    case "yaw-right":
      startRotation(() => {
        yang = (yang + rot_inc) % 360;
      });
      break;
    case "reset":
      xang = yang = zang = 0;
      break;
    default:
      stopRotation();
  }
});

// ----------------------------------------------
// End simuation control
// ----------------------------------------------

let gl_xz, gl_yz, gl_xy, gl_xyz;
let program_xz, program_yz, program_xy, program_xyz;

let buffers = {};

const SCALE = 1.75;
const PROPELLER_Z_OFFSET = -0.37;

function facesToVertices(vertices, faces) {
  const vertexArray = [];
  for (let i = 0; i < faces.length; i++) {
    const face = faces[i];
    for (let j = 0; j < face.length; j++) {
      const idx = face[j];
      vertexArray.push(vertices[idx][0]);
      vertexArray.push(vertices[idx][1]);
      vertexArray.push(vertices[idx][2]);
      vertexArray.push(1.0);
    }
  }
  return vertexArray;
}

function initBuffers(gl, contextId) {
  const planeVertices = facesToVertices(Vpl, Fpl);
  const planeBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, planeBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, flatten(planeVertices), gl.STATIC_DRAW);
  buffers[contextId + "_plane"] = {
    buffer: planeBuffer,
    count: planeVertices.length / 4,
  };

  const propellerVertices = facesToVertices(Vpp, Fpp);
  const propellerBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, propellerBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, flatten(propellerVertices), gl.STATIC_DRAW);
  buffers[contextId + "_propeller"] = {
    buffer: propellerBuffer,
    count: propellerVertices.length / 4,
  };
}

function getProjectionMatrix(viewType, gl) {
  const canvas = gl.canvas;
  const width = canvas.width || canvas.clientWidth;
  const height = canvas.height || canvas.clientHeight;
  const aspect = width / height;

  if (viewType === "xyz") {
    return perspective(45, aspect, 0.1, 100.0);
  } else {
    const size = 2.0;
    return ortho(-size * aspect, size * aspect, -size, size, -10.0, 10.0);
  }
}

function getViewMatrix(viewType) {
  if (viewType === "xz") {
    return lookAt(vec3(0, 3, 0), vec3(0, 0, 0), vec3(0, 0, 1));
  } else if (viewType === "yz") {
    return lookAt(vec3(0, 0, 3), vec3(0, 0, 0), vec3(0, 1, 0));
  } else if (viewType === "xy") {
    return lookAt(vec3(3, 0, 0), vec3(0, 0, 0), vec3(0, 1, 0));
  } else if (viewType === "xyz") {
    return lookAt(vec3(0, 0, -3), vec3(0, 0, 0), vec3(0, 1, 0));
  }
}

function getAirplaneModelMatrix() {
  let model = mat4();
  model = mult(model, scalem(SCALE, SCALE, SCALE));
  model = mult(model, rotate(-xang, vec3(1, 0, 0)));
  model = mult(model, rotate(-yang, vec3(0, 1, 0)));
  model = mult(model, rotate(-zang, vec3(0, 0, 1)));
  return model;
}

function getPropellerModelMatrix() {
  let model = mat4();
  model = mult(model, scalem(SCALE, SCALE, SCALE));
  model = mult(model, rotate(-xang, vec3(1, 0, 0)));
  model = mult(model, rotate(-yang, vec3(0, 1, 0)));
  model = mult(model, rotate(-zang, vec3(0, 0, 1)));
  model = mult(model, translate(vec3(0, 0, PROPELLER_Z_OFFSET)));
  model = mult(model, rotate(rot, vec3(0, 0, 1)));
  return model;
}

function drawProp(gl, program, propellerBuffer, viewMatrix, propsForPropeller) {
  gl.useProgram(program);

  const vertex = gl.getAttribLocation(program, "vertex");
  gl.bindBuffer(gl.ARRAY_BUFFER, propellerBuffer.buffer);
  gl.vertexAttribPointer(vertex, 4, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(vertex);

  const viewLoc = gl.getUniformLocation(program, "View");
  gl.uniformMatrix4fv(viewLoc, false, flatten(viewMatrix));

  const propsLoc = gl.getUniformLocation(program, "props");
  gl.uniform4fv(propsLoc, propsForPropeller);

  const zTransLoc = gl.getUniformLocation(program, "z_translation");
  gl.uniform1f(zTransLoc, PROPELLER_Z_OFFSET);

  const colorLoc = gl.getUniformLocation(program, "color");

  gl.uniform4fv(colorLoc, [0.6, 0.6, 0.6, 1.0]);
  for (let i = 0; i < propellerBuffer.count; i += 3) {
    gl.drawArrays(gl.LINE_LOOP, i, 3);
  }

  gl.uniform4fv(colorLoc, [0.3, 0.3, 0.3, 1.0]);
  gl.drawArrays(gl.TRIANGLES, 0, propellerBuffer.count);
}

function draw(gl, program, viewType, propsForAirplane, propsForPropeller) {
  if (!gl || !program) return;

  gl.viewport(
    0,
    0,
    gl.canvas.width || gl.canvas.clientWidth,
    gl.canvas.height || gl.canvas.clientHeight
  );

  gl.clearColor(0.5, 0.7, 1.0, 1.0);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  if (viewType === "xyz") {
    gl.enable(gl.DEPTH_TEST);
  } else {
    gl.disable(gl.DEPTH_TEST);
  }

  const projection = getProjectionMatrix(viewType, gl);
  const view = getViewMatrix(viewType);
  const viewMatrix = mult(projection, view);

  gl.useProgram(program);

  const viewLoc = gl.getUniformLocation(program, "View");
  gl.uniformMatrix4fv(viewLoc, false, flatten(viewMatrix));

  const propsLoc = gl.getUniformLocation(program, "props");
  gl.uniform4fv(propsLoc, propsForAirplane);

  const zTransLoc = gl.getUniformLocation(program, "z_translation");
  gl.uniform1f(zTransLoc, 0.0);

  const vertex = gl.getAttribLocation(program, "vertex");
  const colorLoc = gl.getUniformLocation(program, "color");

  const contextId = gl.canvas.id;
  const planeBuffer = buffers[contextId + "_plane"];
  const propellerBuffer = buffers[contextId + "_propeller"];

  if (!planeBuffer || !propellerBuffer) return;

  gl.bindBuffer(gl.ARRAY_BUFFER, planeBuffer.buffer);
  gl.vertexAttribPointer(vertex, 4, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(vertex);

  gl.uniform4fv(colorLoc, [0.6, 0.6, 0.6, 1.0]);
  for (let i = 0; i < planeBuffer.count; i += 3) {
    gl.drawArrays(gl.LINE_LOOP, i, 3);
  }

  gl.uniform4fv(colorLoc, [0.5, 0.5, 0.5, 1.0]);
  gl.drawArrays(gl.TRIANGLES, 0, planeBuffer.count);

  const xAxisData = flatten([
    A[0][0],
    A[0][1],
    A[0][2],
    1.0,
    A[1][0],
    A[1][1],
    A[1][2],
    1.0,
  ]);
  const xAxisBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, xAxisBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, xAxisData, gl.STATIC_DRAW);
  gl.vertexAttribPointer(vertex, 4, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(vertex);
  gl.uniform4fv(colorLoc, [1.0, 0.0, 0.0, 1.0]);
  gl.drawArrays(gl.LINES, 0, 2);

  const yAxisData = flatten([
    A[2][0],
    A[2][1],
    A[2][2],
    1.0,
    A[3][0],
    A[3][1],
    A[3][2],
    1.0,
  ]);
  const yAxisBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, yAxisBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, yAxisData, gl.STATIC_DRAW);
  gl.vertexAttribPointer(vertex, 4, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(vertex);
  gl.uniform4fv(colorLoc, [0.0, 1.0, 0.0, 1.0]);
  gl.drawArrays(gl.LINES, 0, 2);

  const zAxisData = flatten([
    A[4][0],
    A[4][1],
    A[4][2],
    1.0,
    A[5][0],
    A[5][1],
    A[5][2],
    1.0,
  ]);
  const zAxisBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, zAxisBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, zAxisData, gl.STATIC_DRAW);
  gl.vertexAttribPointer(vertex, 4, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(vertex);
  gl.uniform4fv(colorLoc, [0.0, 0.0, 1.0, 1.0]);
  gl.drawArrays(gl.LINES, 0, 2);

  drawProp(gl, program, propellerBuffer, viewMatrix, propsForPropeller);
}

function renderAll() {
  const xangRad = (xang * Math.PI) / 180;
  const yangRad = (yang * Math.PI) / 180;
  const zangRad = (zang * Math.PI) / 180;
  const rotRad = (rot * Math.PI) / 180;

  if (gl_xz && program_xz) {
    const propsForAirplane = [xangRad, yangRad, 0.0, SCALE];
    const propsForPropeller = [xangRad, yangRad, rotRad, SCALE];
    draw(gl_xz, program_xz, "xz", propsForAirplane, propsForPropeller);
  }
  if (gl_yz && program_yz) {
    const propsForAirplane = [xangRad, 0.0, 0.0, SCALE];
    const propsForPropeller = [xangRad, 0.0, rotRad, SCALE];
    draw(gl_yz, program_yz, "yz", propsForAirplane, propsForPropeller);
  }
  if (gl_xy && program_xy) {
    const propsForAirplane = [0.0, yangRad, zangRad, SCALE];
    const propsForPropeller = [0.0, yangRad, zangRad + rotRad, SCALE];
    draw(gl_xy, program_xy, "xy", propsForAirplane, propsForPropeller);
  }
  if (gl_xyz && program_xyz) {
    const propsForAirplane = [xangRad, yangRad, zangRad, SCALE];
    const propsForPropeller = [xangRad, yangRad, zangRad + rotRad, SCALE];
    draw(gl_xyz, program_xyz, "xyz", propsForAirplane, propsForPropeller);
  }
}

function init() {
  const canvas_xz = document.getElementById("xz");
  gl_xz = canvas_xz.getContext("webgl");
  const canvas_yz = document.getElementById("yz");
  gl_yz = canvas_yz.getContext("webgl");
  const canvas_xy = document.getElementById("xy");
  gl_xy = canvas_xy.getContext("webgl");
  const canvas_xyz = document.getElementById("xyz");
  gl_xyz = canvas_xyz.getContext("webgl");
  [gl_xz, gl_yz, gl_xy, gl_xyz].forEach((gl) => {
    if (!gl) return;
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.frontFace(gl.CW);
    gl.cullFace(gl.BACK);
  });

  program_xz = initShaders(gl_xz, "vertex-shader", "fragment-shader");
  program_yz = initShaders(gl_yz, "vertex-shader", "fragment-shader");
  program_xy = initShaders(gl_xy, "vertex-shader", "fragment-shader");
  program_xyz = initShaders(gl_xyz, "vertex-shader", "fragment-shader");

  initBuffers(gl_xz, "xz");
  initBuffers(gl_yz, "yz");
  initBuffers(gl_xy, "xy");
  initBuffers(gl_xyz, "xyz");

  gl_xz.canvas.width = gl_xz.canvas.clientWidth;
  gl_xz.canvas.height = gl_xz.canvas.clientHeight;
  gl_yz.canvas.width = gl_yz.canvas.clientWidth;
  gl_yz.canvas.height = gl_yz.canvas.clientHeight;
  gl_xy.canvas.width = gl_xy.canvas.clientWidth;
  gl_xy.canvas.height = gl_xy.canvas.clientHeight;
  gl_xyz.canvas.width = gl_xyz.canvas.clientWidth;
  gl_xyz.canvas.height = gl_xyz.canvas.clientHeight;

  renderAll();

  setInterval(function () {
    rot = (rot + rot_inc) % 360;
    renderAll();
  }, 100);

  const originalStartRotation = window.startRotation || startRotation;
  window.startRotation = function (rotationFunc) {
    originalStartRotation(function () {
      rotationFunc();
      renderAll();
    });
  };
}

window.addEventListener("load", init);
