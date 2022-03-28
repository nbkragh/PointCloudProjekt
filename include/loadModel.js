function getOBJdoc(gl, fileName, scale) {
	var reverse = false;
	var request = new XMLHttpRequest();
	request.onreadystatechange = function () {
		if (request.readyState === 4 && request.status !== 404) {
			
			gl.objDoc = new OBJDoc(fileName);
			var result = gl.objDoc.parse(request.responseText, scale, reverse);
			if (!result) {
				gl.objDoc = null; gl.drawingInfo = null;
				console.log("OBJ file parsing error.");
				return;
			}
		}
	}
	request.open('GET', fileName, true);
	request.send();
}


function readXYZdocument(gl, fileName) {
	var request = new XMLHttpRequest();
	request.onreadystatechange = function () {
		if (request.readyState === 4 && request.status !== 404) {
			gl.objDoc = new OBJDoc(fileName);	// used as readyflag for the tick()
			gl.objDoc.result = parseXYZData(request.response);
			if (gl.objDoc.result.length < 1) {
				gl.objDoc = null; gl.drawingInfo = null;
				console.log(".XYZ file parsing error.");
				return;
			}
		}
	}
	
	request.open('GET', fileName, true);
	request.send();
}

function readTXTdocument(gl, fileName){
	var request = new XMLHttpRequest();
	request.onreadystatechange = function () {
		if (request.readyState === 4 && request.status !== 404) {
			gl.objDoc = new OBJDoc(fileName);	// used as readyflag for the tick()
			gl.objDoc.result = parseXYZData(request.response, gl);
			if (gl.objDoc.result.length < 1) {
				gl.objDoc = null; gl.drawingInfo = null;
				console.log(".txt file parsing error.");
				return;
			}
		}
	}
	request.open('GET', fileName, true);
	request.send();
}

function parseXYZData(requestResponse, gl){
	var lines = requestResponse.split('\n');
	lines.push(null); 
  	var index = 0;    
	console.log(lines.length," lines of points");
	var result = new Array();
	var line;         

	while ((line = lines[index++]) != null) {
		words = line.trim().split(/\s+/);
		if(words[0][0] !== '#' && words.length >= 3){
			let wordindex = 0
			for (; wordindex < words.length; wordindex++) {
				result.push(parseFloat(words[wordindex]));
			}
			gl.numberofLineWords = wordindex;
		}
	}
	gl.numberofDataLines = lines.length;
	return result;
}

function toBufferDataObj(result, gl){
	var drawingInfo = new Object();
	drawingInfo.indices = new Uint32Array(gl.numberofDataLines);
	drawingInfo.groupColorIndices = new Float32Array(gl.numberofDataLines);

	drawingInfo.vertices = new Float32Array(result.length/2);
	drawingInfo.realColors = new Float32Array(result.length/2);
	drawingInfo.idColors = new Float32Array(result.length/2);
	
	let verticeindex = 0;
	let realcolorindex = 0;
	let idcolorindex = 0;
	for (let lineindex = 0; lineindex < gl.numberofDataLines; lineindex++) {
		drawingInfo.indices[lineindex] = lineindex;
		var idColor = idToNormalizedFloatColor(lineindex);
		
		const lineindexoffset = lineindex*gl.numberofLineWords;

		drawingInfo.vertices[verticeindex++] = result[lineindexoffset];
		drawingInfo.vertices[verticeindex++] = result[lineindexoffset+1];
		drawingInfo.vertices[verticeindex++] = result[lineindexoffset+2];

		drawingInfo.realColors[realcolorindex++] = result[lineindexoffset+3]/255;
		drawingInfo.realColors[realcolorindex++] = result[lineindexoffset+4]/255;
		drawingInfo.realColors[realcolorindex++] = result[lineindexoffset+5]/255;

		drawingInfo.idColors[idcolorindex++] = idColor[0];
		drawingInfo.idColors[idcolorindex++] = idColor[1];
		drawingInfo.idColors[idcolorindex++] = idColor[2];

		/*
		for (let wordindex = indexoffset; wordindex < indexoffset+gl.numberofLineWords; wordindex++) {
			if(indexoffset < 60 ) console.log(result[wordindex]);

			wordindex < indexoffset+3 ?  : 
			
		}*/
		
		//obj.groupColors[triindex] = 256;obj.groupColors[triindex+1] = 256;obj.groupColors[triindex+2] = 256;
		//if(lineindex%3 === 0) drawingInfo.groupColorIndices[lineindex/3] = isNaN(groupColorMap[lineindex/3]) ? -1 : groupColorMap[lineindex/3];		
	}
	//console.log(obj);
	//console.log(gl);
	return drawingInfo;
}

function idToIntColor(id){
	return [((id>>16) & 0xFF),((id>>8) & 0xFF),(id & 0xFF)];
}

function idToNormalizedFloatColor(id){
	var color = idToIntColor(id);
	return [color[0]/0xFF,color[1]/0xFF,color[2]/0xFF];
}

function intColorToId(color){
	return (color[0]<<16)+(color[1]<<8)+color[2];
}

const groupColorMap = {
	0 : 0,
	1 : 0,
	2 : 0,
	3 : 0,
	4 : 0,
	5 : 0,
	6 : 1,
	7 : 1,
	8 : 1,
	9 : 1,
	10 : 2,
	11 : 2,
	12 : 2,
	13 : 2,
	14 : 2,
	15 : 2,
	16 : 3,
	17 : 3
}

function readSomeLines(file, maxlines, forEachLine, onComplete) {
    var CHUNK_SIZE = 500; // 50kb, arbitrarily chosen.
    var decoder = new TextDecoder();
    var offset = 0;
    var linecount = 0;
    var linenumber = 0;
    var results = '';
    var fr = new FileReader();
    fr.onload = function() {
        // Use stream:true in case we cut the file
        // in the middle of a multi-byte character
        results += decoder.decode(fr.result, {stream: true});
        var lines = results.split('\n');
        results = lines.pop(); // In case the line did not end yet.
        linecount += lines.length;
    
        if (linecount > maxlines) {
            // Read too many lines? Truncate the results.
            lines.length -= linecount - maxlines;
            linecount = maxlines;
        }
    
        for (var i = 0; i < lines.length; ++i) {
            forEachLine(lines[i] + '\n');
        }
        offset += CHUNK_SIZE;
        seek();
    };
    fr.onerror = function() {
        onComplete(fr.error);
    };
    seek();
    
    function seek() {
        if (linecount === maxlines) {
            // We found enough lines.
            onComplete("finish"); // Done.
            return;
        }
        if (offset !== 0 && offset >= file.size) {
            // We did not find all lines, but there are no more lines.
            forEachLine(results); // This is from lines.pop(), before.
            onComplete("flushing last line"); // Done
            return;
        }
		if(offset !== 0 && offset < file.size){
			console.log("chunk")
		}
        var slice = file.slice(offset, offset + CHUNK_SIZE);
		//console.log(typeof(file),typeof(slice));
        fr.readAsArrayBuffer(slice);
    }
}
