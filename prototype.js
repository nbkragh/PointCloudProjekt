window.onload = function () {
	
    var canvas = document.getElementById("c");
    gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true });
    if (!gl) {
        console.log("no gl : " + gl)
    }
	gl.enable(gl.DEPTH_TEST);
	gl.clearColor(1.0, 1.0, 1.0, 0.0);
	
	gl.nav = {};
	gl.nav.eye = vec3(50.0, 50.0, 50.0);
	gl.nav.at = vec3(-4.435, 2.214, 0.737);
	gl.nav.up = vec3(0.0, 1.0, 0.0);
	 
	gl.Mvalues = mat4();
    gl.Vvalues = lookAt(gl.nav.eye, gl.nav.at, gl.nav.up);
    gl.Pvalues = perspective(30, 1, 1, 100);
	
	gl.buffers = {};
	gl.bufferLimit = 10000000;
	gl.data = null;
	gl.objDoc = null;	
	gl.modelReady = false;
	gl.cameramoving = false;
	gl.data = {};
	gl.data.fill = 0;	//how many points has been filled into the data
	gl.data.priorfill = 0;
	gl.data.indices = new Uint32Array(gl.bufferLimit);
	gl.data.vertices = new Float32Array(gl.bufferLimit*3);
	gl.data.realColors = new Float32Array(gl.bufferLimit*3);
	gl.data.segmentColorIndices = new Float32Array(gl.bufferLimit);
	
	gl.packageManager = new Object();
	gl.packageManager.waitings = Array();
	gl.packageManager.onCPU = Array();
	gl.packageManager.onGPU = Array();
	gl.packageManager.backendPackages = Array();

	initEventHandlers(gl, canvas);
	gl.program = initShaders(gl, "vertex-shader", "fragment-shader");
	var M = gl.getUniformLocation(gl.program, "M");
    var V = gl.getUniformLocation(gl.program, "V");
    var P = gl.getUniformLocation(gl.program, "P");

	initVertexBuffers(gl);
	initSegmentColorIndex(gl, 256)
	gl.useProgram(gl.program);
	gl.bindVertexArray(gl.buffers.vao);



	var modelNumber = 1;
	var path = "model/distribute/lobby_1/Annotations/output/test_";
	readTXTdocument(gl,path,modelNumber);
	tick();
    function tick() {
		if (gl.modelReady && !gl.cameramoving) {
			console.log("modelReady, points: ",gl.numberofDataLines);
			gl.objDoc = null;
			updateBuffers(gl); 
			readTXTdocument(gl, path, ++modelNumber);
			
			gl.modelReady = false;
		
			//console.log('loading') 
		}else if(gl.cameramoving){
	
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

			draw(0, 200)
		} else {
			draw(0,gl.data.fill)
		}
		requestAnimationFrame(tick, canvas);
    };

	function draw(from , to){
		gl.uniformMatrix4fv(M, false, flatten(gl.Mvalues));
		gl.uniformMatrix4fv(V, false, flatten(gl.Vvalues));
		gl.uniformMatrix4fv(P, false, flatten(gl.Pvalues));
				
		//gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
		gl.drawElements(gl.POINTS, to-from, gl.UNSIGNED_INT, from);
	}
}

/////////////////////////////////////////////////////// VERTEX BUFFERS /////////////////////////////////

function initVertexBuffers(gl) {
	gl.buffers.vao = gl.createVertexArray()
	gl.bindVertexArray(gl.buffers.vao);

	gl.buffers.vertices = gl.createBuffer();
	if (!initArrayBuffer(gl,gl.buffers.vertices, gl.bufferLimit*Float32Array.BYTES_PER_ELEMENT*3, 3, gl.FLOAT, 'a_Position', gl.program)) {return -1}
	gl.buffers.realColors = gl.createBuffer();
	if (!initArrayBuffer(gl,gl.buffers.realColors, gl.bufferLimit*Float32Array.BYTES_PER_ELEMENT*3, 3, gl.FLOAT, 'a_RealColor', gl.program)) {return -1}
	gl.buffers.segmentColorIndices = gl.createBuffer();
	if (!initArrayBuffer(gl, gl.buffers.segmentColorIndices, gl.bufferLimit*Float32Array.BYTES_PER_ELEMENT, 1, gl.FLOAT, 'a_TextureCoord', gl.program)) {return -1}
	
	gl.buffers.index = gl.createBuffer();
	if (!gl.buffers.index) return -1;
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.index);
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,gl.bufferLimit*Uint32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW); //DYNAMIC_DRAW for buffersubdata
	
	gl.data.fill = 0;
	return 0;
}
function initArrayBuffer(gl, buffer, data, num, type, attribute, program) {
	// Create a buffer object
	if (!buffer) {
		console.log('Failed to create the buffer object');
		return false;
	}
	// Write data into the buffer object
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
	gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW); //DYNAMIC_DRAW for buffersubdata
	// Assign the buffer object to the attribute variable
	var a_attribute = gl.getAttribLocation(program, attribute);
	if (a_attribute < 0) {
		console.log('Failed to get the storage location of ' + attribute);
		return false;
	}
	gl.vertexAttribPointer(a_attribute, num, type, false, 0, 0);
	// Enable the assignment of the buffer object to the attribute variable
	gl.enableVertexAttribArray(a_attribute);

	gl.bindBuffer(gl.ARRAY_BUFFER, null);

	return true;
}
function updateBuffers(gl){
	gl.bindVertexArray(gl.buffers.vao);

	//var attributeOffset = gl.data.fill*Float32Array.BYTES_PER_ELEMENT*3;
	var attributeOffset = 0;
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.vertices);
	gl.bufferSubData(gl.ARRAY_BUFFER, attributeOffset,gl.data.vertices);
	
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.realColors);
	gl.bufferSubData(gl.ARRAY_BUFFER, attributeOffset,gl.data.realColors);
			
	gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.segmentColorIndices);
	gl.bufferSubData(gl.ARRAY_BUFFER, attributeOffset,gl.data.segmentColorIndices);

	//var indexOffset = gl.data.fill*Uint32Array.BYTES_PER_ELEMENT;
	var indexOffset = 0;
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.index);
	gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, indexOffset,gl.data.indices);

	
	console.log('gl.data.fill after',gl.data.fill);
	return gl.data.fill;
}


var fileNumber = 0;
function readTXTdocument(gl, path, i){
	var request = new XMLHttpRequest();
	var file = path+i+".txt";
	request.onreadystatechange = function () {
		if (request.readyState === 4 && request.status !== 404) {
			gl.objDoc = new OBJDoc(file);	// used as readyflag for the tick()
			gl.objDoc.result = parseXYZData(request.response, gl);
			if (gl.objDoc.result.length < 1) {
				gl.objDoc = null; gl.data = null;
				console.log(".txt file parsing error.");
			}
			todata(gl.objDoc.result, gl);
			gl.modelReady = true;
			
		}else if (request.status == 404){
			console.error("file doesnt exist");
		}
	}
	request.open('GET', file, true);
	request.send();

	function parseXYZData(requestResponse, gl){
		var lines = requestResponse.split('\n');
		lines.push(null); 
		var index = 0;
		var result = new Array();
		var line;         

		while ((line = lines[index++]) != null) {
			words = line.trim().split(/\s+/);
			if(words[0][0] !== '#' && words.length >= 3){
				words.forEach(word => {word = parseFloat(word);});
				result.push(words);
			}
		}
		gl.numberofDataLines = lines.length;
		return result;
	}
}


function todata(result, gl){
	let verticeindex = gl.data.fill*3;
	let colorindex =  gl.data.fill*3;
	gl.data.priorfill = gl.data.priorfill;
	for (let lineindex = 0; lineindex < result.length; lineindex++) {
		gl.data.vertices[verticeindex++] = result[lineindex][0];
		gl.data.vertices[verticeindex++] = result[lineindex][1];
		gl.data.vertices[verticeindex++] = result[lineindex][2];
		
		gl.data.realColors[colorindex++] = 100/255;
		gl.data.realColors[colorindex++] = 40/255;
		gl.data.realColors[colorindex++] = 5/255;

		gl.data.indices[gl.data.fill] = gl.data.fill;
		gl.data.segmentColorIndices[gl.data.fill] = result[lineindex][6];
		gl.data.fill++;
		
	}

	function idToIntColor(id){
		return [((id>>16) & 0xFF),((id>>8) & 0xFF),(id & 0xFF)];
	}
	
	function idToNormalizedFloatColor(id){
		var color = idToIntColor(id);
		return [color[0]/0xFF,color[1]/0xFF,color[2]/0xFF];
	}

	function generateColor(id){
		const color = (new KolorWheel([id*71,50,50])).getRgb();
		color.push(255);
		return color;
	}
	
	
	function addGroupColorsToTexture(gl, groupColorIdStart, groupColors){
		gl.activeTexture(gl.TEXTURE0);
		groupColor = Uint8Array.from(groupColors.flat());
		gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, groupColorIdStart, 1, groupColors.length, gl.RGBA, gl.UNSIGNED_BYTE, groupColors);
	}

	const stepSize = 2;
	const invStepSize = 1/stepSize;
	const offset = [0,0,0];
	const niveau = 0;
	function hashPointTo64bit(point){
		return 
			(BigInt((point[0] - offset[0]) * invStepSize) << 40) |
			(BigInt((point[1] - offset[1]) * invStepSize) << 20) |
			BigInt((point[2] - offset[2]) * invStepSize)

	}
	

}
function initSegmentColorIndex(gl, texturesize){
	gl.useProgram(gl.program);
	gl.segmentIndexTexture = gl.createTexture();
	gl.activeTexture(gl.TEXTURE0);
	gl.bindTexture(gl.TEXTURE_2D,gl.segmentIndexTexture);
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1,  texturesize, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
	gl.uniform1i(gl.getUniformLocation(gl.program, "segmentColorTexture"), 0);
	//gl.generateMipmap(gl.TEXTURE_2D);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

}
/* 
function todata(result, gl){
	let verticeindex = (gl.data.fill-1)*3;
	let indicesindex = gl.data.fill-1;
	for (let lineindex = 0; lineindex < gl.numberofDataLines; lineindex++) {

		gl.data.indices[indicesindex++] = indicesindex+lineindex;
		const lineindexoffset = lineindex*gl.numberofLineWords;

		gl.data.vertices[verticeindex++] = result[lineindexoffset];
		gl.data.vertices[verticeindex++] = result[lineindexoffset+1];
		gl.data.vertices[verticeindex++] = result[lineindexoffset+2];

		//testing
		var color = idToNormalizedFloatColor(fileNumber++);
		gl.data.realColors[verticeindex++] = color[0];
		gl.data.realColors[verticeindex++] = color[1];
		gl.data.realColors[verticeindex++] = color[2];
		
		data.realColors[realcolorindex++] = result[lineindexoffset+3]/255;
		data.realColors[realcolorindex++] = result[lineindexoffset+4]/255;
		data.realColors[realcolorindex++] = result[lineindexoffset+5]/255;
		
		gl.data.fill++;
	}

	function idToIntColor(id){
		return [((id>>16) & 0xFF),((id>>8) & 0xFF),(id & 0xFF)];
	}
	
	function idToNormalizedFloatColor(id){
		var color = idToIntColor(id);
		return [color[0]/0xFF,color[1]/0xFF,color[2]/0xFF];
	}

	function generateColor(id){
		const color = (new KolorWheel([id*71,50,50])).getRgb();
		color.push(255);
		return color;
	}
	function initSegmentColorIndex(gl, texturesize){
		gl.useProgram(gl.program);
		gl.segmentIndexTexture = gl.createTexture();
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D,groupIndexTexture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1,  texturesize, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
		gl.uniform1i(gl.getUniformLocation(gl.program, "segmentColorTexture"), 0);
		//gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

	}
	
	function addGroupColorsToTexture(gl, groupColorIdStart, groupColors){
		gl.activeTexture(gl.TEXTURE0);
		groupColor = Uint8Array.from(groupColors.flat());
		gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, groupColorIdStart, 1, groupColors.length, gl.RGBA, gl.UNSIGNED_BYTE, groupColors);
	}

	const stepSize = 2;
	const invStepSize = 1/stepSize;
	const offset = [0,0,0];
	const niveau = 0;
	function hashPointTo64bit(point){
		return 
			(BigInt((point[0] - offset[0]) * invStepSize) << 40) |
			(BigInt((point[1] - offset[1]) * invStepSize) << 20) |
			BigInt((point[2] - offset[2]) * invStepSize)

	}
	

} */


