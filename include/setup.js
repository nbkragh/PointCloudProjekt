
//////////////////////////////////////////////////////////////////////////////////////////////////////////////
///////////////////////////////////////////////// SETUP //////////////////////////////////////////////////////
//////////////////////////////////////////////////////////////////////////////////////////////////////////////


function setup(gl){
	
	gl.enable(gl.DEPTH_TEST);
	//gl.clearColor(0, 0, 0, 0);
	
	gl.nav = {};
	gl.nav.eye = vec3(-10.0, 2.0, -2.0);
	gl.nav.at = vec3(0, 1,-2);
	gl.nav.up = vec3(0.0, 1.0, 0.0);
	
	gl.Mvalues = mult(rotateX(90),rotateZ(90));
    gl.Vvalues = lookAt(gl.nav.eye, gl.nav.at, gl.nav.up);
    gl.Pvalues = perspective(30, 1, 1, 100);

///////////////////////////////////////////////////////  BUFFERS /////////////////////////////////
	(function initBuffers(gl) {
		///////////////////////////////////////////////// CANVAS
		gl.canvas_program = initShaders(gl, "canvas-vertex-shader", "canvas-fragment-shader");
		gl.useProgram(gl.canvas_program);
		gl.buffers.canvasVAO = gl.createVertexArray();
		gl.bindVertexArray(gl.buffers.canvasVAO);
		gl.buffers.canvas_vertices = gl.createBuffer();
		if (!initArrayBuffer(gl,gl.buffers.canvas_vertices, new Float32Array([
			-1, 1,
			-1, -1,
			1, 1,
			1, -1
		 ]), 2, gl.FLOAT, 'a_Position', gl.canvas_program,gl.STATIC_DRAW)) {return -1}
		

		gl.buffers.canvas_textureCoordinates = gl.createBuffer();
		if (!initArrayBuffer(gl,gl.buffers.canvas_textureCoordinates,new Float32Array([
			0, 1,
			0, 0,
			1, 1,
			1, 0
		]), 2, gl.FLOAT, 'a_Texcoord', gl.canvas_program,gl.STATIC_DRAW)) {return -1}

		gl.buffers.canvasIndex = gl.createBuffer();
		if (!gl.buffers.canvasIndex ) return -1;
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.canvasIndex );
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,Uint8Array.from([0,1,2,3]), gl.STATIC_DRAW); 
		

		//////////////////////////////////////////////// PREOGRESSIVE
		gl.progressive_program = initShaders(gl, "progressive-vertex-shader", "progressive-fragment-shader");
		gl.M = gl.getUniformLocation(gl.progressive_program, "M");
		gl.V = gl.getUniformLocation(gl.progressive_program, "V");
		gl.P = gl.getUniformLocation(gl.progressive_program, "P");
		gl.useProgram(gl.progressive_program);
		gl.uniformMatrix4fv(gl.M, false, flatten(gl.Mvalues));
		gl.uniformMatrix4fv(gl.P, false, flatten(gl.Pvalues));
		
		gl.buffers.progressiveVAO = gl.createVertexArray()
		gl.bindVertexArray(gl.buffers.progressiveVAO);

		gl.buffers.vertices = gl.createBuffer();
		if (!initArrayBuffer(gl,gl.buffers.vertices, gl.bufferPointLimit*Float32Array.BYTES_PER_ELEMENT*3, 3, gl.FLOAT, 'a_Position', gl.progressive_program,gl.DYNAMIC_DRAW)) {return -1}
		//gl.buffers.realColors = gl.createBuffer();
		//if (!initArrayBuffer(gl,gl.buffers.realColors, gl.bufferPointLimit*Float32Array.BYTES_PER_ELEMENT*3, 3, gl.FLOAT, 'a_RealColor', gl.progressive_program,gl.DYNAMIC_DRAW)) {return -1}
		gl.buffers.segmentColorIndices = gl.createBuffer();
		if (!initArrayBuffer(gl, gl.buffers.segmentColorIndices, gl.bufferPointLimit*Uint32Array.BYTES_PER_ELEMENT, 1, gl.UNSIGNED_INT, 'a_SegmentTexCoord', gl.progressive_program,gl.DYNAMIC_DRAW)) {return -1}
		
		
		gl.buffers.index = gl.createBuffer();
		if (!gl.buffers.index) return -1;
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.index);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,gl.bufferPointLimit*Uint32Array.BYTES_PER_ELEMENT, gl.DYNAMIC_DRAW); //DYNAMIC_DRAW for buffersubdata

		//////////////////////////////// PICKING

		gl.picking_program = initShaders(gl, "picking-vertex-shader", "picking-fragment-shader");
		gl.pM = gl.getUniformLocation(gl.picking_program, "M");
		gl.pV = gl.getUniformLocation(gl.picking_program, "V");
		gl.pP = gl.getUniformLocation(gl.picking_program, "P");
		gl.useProgram(gl.picking_program);
		gl.uniformMatrix4fv(gl.pM, false, flatten(gl.Mvalues));
		gl.uniformMatrix4fv(gl.pP, false, flatten(gl.Pvalues));	

		//////////////////////////////////////// SINGLES
		
		gl.singles_program = initShaders(gl, "singles-vertex-shader", "singles-fragment-shader");
		gl.sM = gl.getUniformLocation(gl.singles_program, "M");
		gl.sV = gl.getUniformLocation(gl.singles_program, "V");
		gl.sP = gl.getUniformLocation(gl.singles_program, "P");
		gl.useProgram(gl.singles_program);
		gl.uniformMatrix4fv(gl.sM, false, flatten(gl.Mvalues));
		gl.uniformMatrix4fv(gl.sP, false, flatten(gl.Pvalues));

		gl.buffers.singlesVAO = gl.createVertexArray()
		gl.bindVertexArray(gl.buffers.singlesVAO);

		gl.buffers.singlePointVertices = gl.createBuffer()
		if (!initArrayBuffer(gl,gl.buffers.singlePointVertices, gl.data.singlePointLimit*Float32Array.BYTES_PER_ELEMENT*3, 3, gl.FLOAT, 'a_Position', gl.singles_program,gl.STATIC_DRAW)) {return -1}
		gl.data.singlePointVertices[0] = 60000;
		gl.data.singlePointVertices[1] = 60000;
		gl.data.singlePointVertices[2] = 60000;
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.singlePointVertices);
		gl.bufferData(gl.ARRAY_BUFFER, gl.data.singlePointVertices,gl.STATIC_DRAW );
		
		gl.buffers.singlePointColorIndices = gl.createBuffer();
		if (!initArrayBuffer(gl, gl.buffers.singlePointColorIndices, gl.bufferPointLimit*Uint16Array.BYTES_PER_ELEMENT, 1, gl.UNSIGNED_SHORT, 'a_AnnotationColorCoord', gl.singles_program,gl.DYNAMIC_DRAW)) {return -1}
		
		//if (!initArrayBuffer(gl,gl.buffers.singlePointColors, gl.data.singlePointLimit*Float32Array.BYTES_PER_ELEMENT*3, 3, gl.FLOAT, 'a_Color', gl.singles_program,gl.STATIC_DRAW)) {return -1}
		//gl.data.singlePointColors[0] = 1; gl.data.singlePointColors[1] = 0; gl.data.singlePointColors[2] = 0;
		gl.bindBuffer(gl.ARRAY_BUFFER, gl.buffers.singlePointColorIndices);
		gl.bufferData(gl.ARRAY_BUFFER, gl.data.singlePointColorIndices,gl.STATIC_DRAW );
		

		gl.buffers.singlePointIndices = gl.createBuffer();
		if (!gl.buffers.singlePointIndices) return -1;
		gl.data.singlePointIndices[0] = 0;
		gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.buffers.singlePointIndices);
		gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,gl.data.singlePointLimit*Uint16Array.BYTES_PER_ELEMENT, gl.STATIC_DRAW); 

		gl.bindVertexArray(null);
		
		return 0;

		function initArrayBuffer(gl, buffer, data, num, type, attribute, program, drawmethod) {
			// Create a buffer object
			if (!buffer) {
				console.log('Failed to create the buffer object');
				return false;
			}
			// Write data into the buffer object
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
			gl.bufferData(gl.ARRAY_BUFFER, data, drawmethod); //DYNAMIC_DRAW for buffersubdata
			// Assign the buffer object to the attribute variable
			var a_attribute = gl.getAttribLocation(program, attribute);
			if (a_attribute < 0) {
				console.log('Failed to get the storage location of ' + attribute);
				return false;
			}

			if(type === gl.FLOAT){ 
				gl.vertexAttribPointer(a_attribute, num, type, false, 0, 0);
			} else {
				gl.vertexAttribIPointer(a_attribute, num, type, false, 0, 0);
			}
			// Enable the assignment of the buffer object to the attribute variable
			gl.enableVertexAttribArray(a_attribute);

			gl.bindBuffer(gl.ARRAY_BUFFER, null);

			return true;
		}
	})(gl);
///////////////////////////////////////////////////// TEXTURES
	(function initAnnotationColorsTexture(gl){
		gl.annotationColorsTexture = gl.createTexture();
		gl.useProgram(gl.progressive_program);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D,gl.annotationColorsTexture);
		gl.uniform1i(gl.getUniformLocation(gl.progressive_program, "annotationColorTexture"), 0);
		
		gl.useProgram(gl.singles_program);
		gl.activeTexture(gl.TEXTURE0);
		gl.bindTexture(gl.TEXTURE_2D,gl.annotationColorsTexture);
		gl.uniform1i(gl.getUniformLocation(gl.singles_program, "annotationColorTexture"), 0);

		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
		//void gl.texSubImage2D(target, level, xoffset, yoffset, width, height, format, type, GLintptr offset);
		//gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 1, segmentColors.length*Uint8Array.BYTES_PER_ELEMENT, gl.RGBA, gl.FLOAT, segmentColors);
		
	})(gl);

	(function initSegmentsToAnnotationsTexture(gl){
		gl.segmentsToAnnotationsTexture = gl.createTexture();
		gl.useProgram(gl.progressive_program);
		gl.activeTexture(gl.TEXTURE1);
		gl.bindTexture(gl.TEXTURE_2D,gl.segmentsToAnnotationsTexture);
		//setSegmentToAnnotionTextureData(gl)
		gl.uniform1i(gl.getUniformLocation(gl.progressive_program, "segmentToAnnotationTexture"), 1);
		//gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
	})(gl);

	(function initProgressiveTexture(gl){
		gl.progressiveTexture = gl.createTexture();
		gl.useProgram(gl.canvas_program);
		gl.activeTexture(gl.TEXTURE2);
		gl.bindTexture(gl.TEXTURE_2D,gl.progressiveTexture);
		gl.uniform1i(gl.getUniformLocation(gl.canvas_program, "u_progressive_texture"), 2);
		//gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
	})(gl);
	(function initDepthTexture(gl){
		gl.depth_Texture = gl.createTexture();
		gl.useProgram(gl.canvas_program);
		gl.activeTexture(gl.TEXTURE3);
		gl.bindTexture(gl.TEXTURE_2D, gl.depth_Texture);
		gl.uniform1i(gl.getUniformLocation(gl.canvas_program, "u_depth_texture"), 3);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
		
	})(gl);
	(function initSinglepointsTexture(gl){
		gl.singlepointsTexture = gl.createTexture();
		gl.useProgram(gl.canvas_program);
		gl.activeTexture(gl.TEXTURE4);
		gl.bindTexture(gl.TEXTURE_2D,gl.singlepointsTexture);
		gl.uniform1i(gl.getUniformLocation(gl.canvas_program, "u_singlepoints_texture"), 4);
		//gl.generateMipmap(gl.TEXTURE_2D);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
	})(gl);

	/////////////////////////////////////////////////// FRAMEBUFFERS
	(function initPickingFrameBuffer(gl){
	
		const width = gl.canvas.width; const height = gl.canvas.height;
		// Create a texture to render to
		gl.pickingTexture = gl.createTexture();
		gl.bindTexture(gl.TEXTURE_2D, gl.pickingTexture);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
		
		
		const level = 0;
		const internalFormat = gl.RGBA32I;
		const border = 0;
		const format = gl.RGBA_INTEGER;
		const type = gl.INT;
		const data = null;
		gl.texImage2D(gl.TEXTURE_2D, level, internalFormat,
						width, height, border,
						format, type, data);
	
		// create a depth renderbuffer
		gl.depthBuffer = gl.createRenderbuffer();
		gl.bindRenderbuffer(gl.RENDERBUFFER, gl.depthBuffer);
		gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
		
		
		// Create and bind the framebuffer
		gl.pickingFrameBuffer = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, gl.pickingFrameBuffer);
		
		gl.framebufferTexture2D(gl.FRAMEBUFFER,  gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.pickingTexture, level);
		
		// make a depth buffer and the same size as the targetTexture
		gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, gl.depthBuffer);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		
	})(gl);

	(function initProgressiveFrameBuffer(gl){
		const width = gl.canvas.width, height = gl.canvas.height;

		//gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, width, height);
		gl.bindTexture(gl.TEXTURE_2D, gl.depth_Texture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24,
			width, height, 0,
			gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
		
		gl.bindTexture(gl.TEXTURE_2D,gl.progressiveTexture);
		gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, gl.canvas.width,  gl.canvas.height, 0, gl.RGBA, gl.FLOAT, null);
		// Create and bind the framebuffer
		gl.progressive_FrameBuffer = gl.createFramebuffer();
		gl.bindFramebuffer(gl.FRAMEBUFFER, gl.progressive_FrameBuffer);
		
		
		gl.framebufferTexture2D(gl.FRAMEBUFFER,  gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gl.progressiveTexture, 0);
		
		// make a depth buffer and the same size as the targetTexture
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, gl.depth_Texture, 0);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		
	})(gl);
}
