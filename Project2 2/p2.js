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
        zang = (zang + rot_inc) % 360;
      });
      break;
    case "roll-right":
      startRotation(() => {
        zang = (zang - rot_inc) % 360;
      });
      break;
    case "yaw-left":
      startRotation(() => {
        yang = (yang + rot_inc) % 360;
      });
      break;
    case "yaw-right":
      startRotation(() => {
        yang = (yang - rot_inc) % 360;
      });
      break;
    case "reset":
      xang = yang = zang = 0;
      break;
    default:
      stopRotation();
  }
});

// start of my code
let webgl_context = null;
let yaw_context = null;
let pitch_context = null;
let roll_context = null;
let attr_vertex = null;
let uniform_props = null;
let uniform_color = null;
let uniform_z_translation = null;
let uniform_view = null;
let vertex_data = [];
let canvas = null;
let program = null;
let count = 2;
let size = 3;
let axis_index = 0;
let viewMatrix = lookAt( vec3(0.0,0.0,0.0), vec3(0.0,0.0,0.0), vec3(0.0,0.0,0.0) );
let airplane_count = 0;
let propeller_count = 0;
let axis_start = 0;
let axis_count = 0;
let modelScale = 1.75;
let canvases = {};

function configure() {

  const canvasIds = ["xz", "yz", "xy", "xyz"];
  canvasIds.forEach((id) => {
    canvas = document.getElementById( id );
    webgl_context = canvas.getContext( "webgl" );
    program = initShaders( webgl_context, "vertex-shader", "fragment-shader" );
    webgl_context.useProgram( program );
    webgl_context.viewport( 0, 0, canvas.width, canvas.height );
    webgl_context.enable( webgl_context.DEPTH_TEST );
    attr_vertex = webgl_context.getAttribLocation( program, "vertex" );
    uniform_props = webgl_context.getUniformLocation( program, "props" );
    uniform_color = webgl_context.getUniformLocation( program, "color" );
    uniform_z_translation = webgl_context.getUniformLocation(program, "z_translation");
    uniform_view = webgl_context.getUniformLocation( program, "View" );  
    webgl_context.uniformMatrix4fv( uniform_view, false, flatten( viewMatrix ) );

    allocateMemory();

    canvases[id] = {
      webgl_context,
      program,
      attr_vertex,
      uniform_color,
      uniform_props,
      uniform_z_translation,
      canvas,
    };
  });
}


function createVertexData() {
  let row = 0;

  airplane_count = Fpl.length * 3;

  for ( let i=0; i<Fpl.length; i++ ) {
      
      vertex_data[row++] = Vpl[ Fpl[i][0] ];
      vertex_data[row++] = Vpl[ Fpl[i][1] ];
      vertex_data[row++] = Vpl[ Fpl[i][2] ];
      
  }

  axis_index = vertex_data.length;

  propeller_count = Fpp.length * 3;
  for ( let i=0; i<Fpp.length; i++ ) {
      
    vertex_data[row++] = Vpp[ Fpp[i][0] ];
    vertex_data[row++] = Vpp[ Fpp[i][1] ];
    vertex_data[row++] = Vpp[ Fpp[i][2] ];
    
}

  
  for ( let i=0; i<A.length; i++ ) {
       vertex_data[row++] = A[i];
  }
}


function allocateMemory() {
  let buffer_id = webgl_context.createBuffer();
  webgl_context.bindBuffer( webgl_context.ARRAY_BUFFER, buffer_id );
  webgl_context.vertexAttribPointer( attr_vertex, 3, webgl_context.FLOAT, false, 0, 0 );
  webgl_context.enableVertexAttribArray( attr_vertex );
  webgl_context.bufferData( webgl_context.ARRAY_BUFFER, flatten(vertex_data), webgl_context.STATIC_DRAW );
  
}


function draw(
  canvasObj,
  propsForAirplane,
  propsForPropeller) {

  let webgl_context = canvasObj.webgl_context
  let uniform_color = canvasObj.uniform_color;
  let uniform_props = canvasObj.uniform_props;
  let uniform_translation = canvasObj.uniform_z_translation;

  webgl_context.clear(webgl_context.COLOR_BUFFER_BIT | webgl_context.DEPTH_BUFFER_BIT);

  webgl_context.uniform4f( uniform_props, 
    propsForAirplane[0], 
    propsForAirplane[1], 
    propsForAirplane[2],
      1.75);

    webgl_context.uniform1f( uniform_translation, 0);
      
  let i = 0;
  let j = 0;
  
  webgl_context.uniform4f( uniform_color, 0.60, 0.60, 0.60, 1.0 );
  for ( j=0; j<axis_index; j+=size) { 
      webgl_context.drawArrays( webgl_context.LINE_STRIP, j, size );    
  }
  webgl_context.uniform4f( uniform_color, 0.81, 0.81, 0.81, 1.0 ); 
  webgl_context.drawArrays( webgl_context.TRIANGLES, 0, i+=axis_index );
  i=axis_index + propeller_count
  webgl_context.uniform4f( uniform_color, 1.0, 0.0, 0.0, 1.0 );
  webgl_context.drawArrays( webgl_context.LINES, i, count);
  i+=count;
  webgl_context.uniform4f( uniform_color, 0.0, 1.0, 0.0, 1.0 );
  webgl_context.drawArrays( webgl_context.LINES, i, count);
  i+=count;
  webgl_context.uniform4f( uniform_color, 0.0, 0.0, 1.0, 1.0 );
  webgl_context.drawArrays( webgl_context.LINES, i, count);
    
  drawProp(
    webgl_context, 
    propsForPropeller, 
    uniform_translation, 
    uniform_color,
    uniform_props
  );

}

function drawProp(webgl_context, 
  propsForPropeller, 
  uniform_translation, 
  uniform_color,
  uniform_props) {

  webgl_context.uniform4f( 
    uniform_props, 
    propsForPropeller[0], 
    propsForPropeller[1],  
    propsForPropeller[2],
    1.75);

  webgl_context.uniform1f( uniform_translation, -0.37);
      
  let i = 0;
  let j = 0;
  
  webgl_context.uniform4f( uniform_color, 0.60, 0.60, 0.60, 1.0 );
  for ( j=axis_index; j<axis_index+propeller_count; j+=size) { 
      webgl_context.drawArrays( webgl_context.LINE_STRIP, j, size );    
  }
  webgl_context.uniform4f( uniform_color, 0.81, 0.81, 0.81, 1.0 ); 
  webgl_context.drawArrays( webgl_context.TRIANGLES, axis_index, propeller_count );

}

function drawAll() {
  rot = (rot + rot_inc) % 360;

  const propellerTrans = vec3(0.0, 0.0, 1.0);

  draw(
    canvases["xz"],
    vec4(radians(-90), radians(yang), 0.0, modelScale),
    vec4(radians(-90), radians(yang), radians(rot), modelScale),
    propellerTrans
  );

  draw(
    canvases["yz"],
    vec4(radians(xang), 0.0, 0.0, modelScale),
    vec4(radians(xang), 0.0, radians(rot), modelScale),
    propellerTrans
  );

  draw(
    canvases["xy"],
    vec4(0.0, radians(-90), radians(zang), modelScale),
    vec4(0.0, radians(-90), radians(zang + rot), modelScale),
    propellerTrans
  );

  draw(
    canvases["xyz"],
    vec4(radians(xang), radians(yang), radians(zang), modelScale),
    vec4(radians(xang), radians(yang), radians(zang + rot), modelScale),
    propellerTrans
  );

}


createVertexData();
configure();
setInterval( drawAll, 100 );