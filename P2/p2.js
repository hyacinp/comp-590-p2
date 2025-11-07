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
    [0.0, 0.0, 1.0]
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

document.addEventListener('mouseup', stopRotation);

document.addEventListener('mousedown', function (event) {
    switch ( event.target.id ) {
        case "pitch-up":
            startRotation(() => { xang = ( xang + rot_inc ) % 360; });
            break;
        case "pitch-down":
            startRotation(() => { xang = ( xang - rot_inc ) % 360; });
            break;
        case "roll-left":
            startRotation(() => { zang = ( zang + rot_inc ) % 360; });
            break;
        case "roll-right":
            startRotation(() => { zang = ( zang - rot_inc ) % 360; });
            break;
        case "yaw-left":
            startRotation(() => { yang = ( yang + rot_inc ) % 360; });
            break;
        case "yaw-right":
            startRotation(() => { yang = ( yang - rot_inc ) % 360; });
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

class FlightRenderer {
  constructor(canvasId) {
    this.canvas = document.getElementById(canvasId);
    this.gl = this.canvas.getContext("webgl");
    this.program = null;
    this.buffers = {};
    this.locations = {};
    this.modelData = {
      airplaneVertices: 0,
      propellerVertices: 0,
      propellerStart: 0,
      axisStart: 0
    };

    this.initialize();
  }

  initialize() {
    this.program = initShaders(this.gl, "vertex-shader", "fragment-shader");
    this.gl.useProgram(this.program);

    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.gl.enable(this.gl.DEPTH_TEST);

    this.locations.vertex = this.gl.getAttribLocation(this.program, "vertex");
    this.locations.props = this.gl.getUniformLocation(this.program, "props");
    this.locations.color = this.gl.getUniformLocation(this.program, "color");
    this.locations.translation = this.gl.getUniformLocation(this.program, "z_translation");
    this.locations.view = this.gl.getUniformLocation(this.program, "View");

    let identityMatrix = lookAt(vec3(0, 0, 0), vec3(0, 0, 0), vec3(0, 0, 0));
    this.gl.uniformMatrix4fv(this.locations.view, false, flatten(identityMatrix));
  }

  loadGeometry(vertexArray, airplaneCount, propStart, propCount) {
    this.modelData.airplaneVertices = airplaneCount;
    this.modelData.propellerStart = propStart;
    this.modelData.propellerVertices = propCount;
    this.modelData.axisStart = propStart + propCount;

    let buffer = this.gl.createBuffer();
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, buffer);
    this.gl.bufferData(this.gl.ARRAY_BUFFER, flatten(vertexArray), this.gl.STATIC_DRAW);
    this.gl.vertexAttribPointer(this.locations.vertex, 3, this.gl.FLOAT, false, 0, 0);
    this.gl.enableVertexAttribArray(this.locations.vertex);
  }

  setTransform(xRot, yRot, zRot, scale, zTrans) {
    this.gl.uniform4f(this.locations.props, xRot, yRot, zRot, scale);
    this.gl.uniform1f(this.locations.translation, zTrans);
  }

  setColor(r, g, b, a) {
    this.gl.uniform4f(this.locations.color, r, g, b, a);
  }

  clearScreen() {
    this.gl.clear(this.gl.COLOR_BUFFER_BIT | this.gl.DEPTH_BUFFER_BIT);
  }

  drawTriangleOutlines(startIdx, count) {
    for (let i = startIdx; i < startIdx + count; i += 3) {
      this.gl.drawArrays(this.gl.LINE_STRIP, i, 3);
    }
  }

  drawTrianglesFilled(startIdx, count) {
    this.gl.drawArrays(this.gl.TRIANGLES, startIdx, count);
  }

  drawLines(startIdx, count) {
    this.gl.drawArrays(this.gl.LINES, startIdx, count);
  }

  renderAircraft(xRot, yRot, zRot) {
    this.clearScreen();

    this.setTransform(xRot, yRot, zRot, 1.75, 0.0);
    this.setColor(0.6, 0.6, 0.6, 1.0);
    this.drawTriangleOutlines(0, this.modelData.airplaneVertices);
    this.setColor(0.81, 0.81, 0.81, 1.0);
    this.drawTrianglesFilled(0, this.modelData.airplaneVertices);

    let axisIdx = this.modelData.axisStart;
    this.setColor(1.0, 0.0, 0.0, 1.0);
    this.drawLines(axisIdx, 2);
    this.setColor(0.0, 1.0, 0.0, 1.0);
    this.drawLines(axisIdx + 2, 2);
    this.setColor(0.0, 0.0, 1.0, 1.0);
    this.drawLines(axisIdx + 4, 2);
  }

  renderPropeller(xRot, yRot, zRot) {
    this.setTransform(xRot, yRot, zRot, 1.75, -0.37);
    this.setColor(0.6, 0.6, 0.6, 1.0);
    this.drawTriangleOutlines(this.modelData.propellerStart, this.modelData.propellerVertices);
    this.setColor(0.81, 0.81, 0.81, 1.0);
    this.drawTrianglesFilled(this.modelData.propellerStart, this.modelData.propellerVertices);
  }
}

class GeometryBuilder {
  constructor() {
    this.vertices = [];
    this.airplaneCount = 0;
    this.propellerStart = 0;
    this.propellerCount = 0;
  }

  build() {
    this.airplaneCount = Fpl.length * 3;
    for (let i = 0; i < Fpl.length; i++) {
      this.vertices.push(Vpl[Fpl[i][0]]);
      this.vertices.push(Vpl[Fpl[i][1]]);
      this.vertices.push(Vpl[Fpl[i][2]]);
    }

    this.propellerStart = this.vertices.length;
    this.propellerCount = Fpp.length * 3;
    for (let i = 0; i < Fpp.length; i++) {
      this.vertices.push(Vpp[Fpp[i][0]]);
      this.vertices.push(Vpp[Fpp[i][1]]);
      this.vertices.push(Vpp[Fpp[i][2]]);
    }

    for (let i = 0; i < A.length; i++) {
      this.vertices.push(A[i]);
    }

    return {
      vertices: this.vertices,
      airplaneCount: this.airplaneCount,
      propellerStart: this.propellerStart,
      propellerCount: this.propellerCount
    };
  }
}

let renderers = {};
let geometry = null;

function setupSimulation() {
  let builder = new GeometryBuilder();
  geometry = builder.build();

  ["xz", "yz", "xy", "xyz"].forEach(id => {
    renderers[id] = new FlightRenderer(id);
    renderers[id].loadGeometry(
      geometry.vertices,
      geometry.airplaneCount,
      geometry.propellerStart,
      geometry.propellerCount
    );
  });
}

const VIEW_CONFIGS = {
  xz: {
    planeOffset: { x: -90, y: 0, z: 0 },
    propOffset: { x: -90, y: 0, z: 0 }
  },
  yz: {
    planeOffset: { x: 0, y: 0, z: 0 },
    propOffset: { x: 0, y: 0, z: 0 }
  },
  xy: {
    planeOffset: { x: 0, y: -90, z: 0 },
    propOffset: { x: 0, y: -90, z: 0 }
  },
  xyz: {
    planeOffset: { x: 0, y: 0, z: 0 },
    propOffset: { x: 0, y: 0, z: 0 }
  }
};

function calculateRotations(viewId, isPropeller) {
  let config = VIEW_CONFIGS[viewId];
  let offset = isPropeller ? config.propOffset : config.planeOffset;

  let xRot = radians(xang + offset.x);
  let yRot = radians(yang + offset.y);
  let zRot = radians((isPropeller ? rot : 0) + zang + offset.z);

  return { x: xRot, y: yRot, z: zRot };
}

function renderFrame() {
  rot = (rot + rot_inc) % 360;

  Object.keys(renderers).forEach(viewId => {
    let renderer = renderers[viewId];
    let planeRot = calculateRotations(viewId, false);
    let propRot = calculateRotations(viewId, true);

    renderer.renderAircraft(planeRot.x, planeRot.y, planeRot.z);
    renderer.renderPropeller(propRot.x, propRot.y, propRot.z);
  });
}

setupSimulation();
setInterval(renderFrame, 100);

