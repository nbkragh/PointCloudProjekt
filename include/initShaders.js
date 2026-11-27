//
//  initShaders.js
//

function initShaders( gl, vertexShaderId, fragmentShaderId )
{
    var vertShdr;
    var fragShdr;
    var isWebGL2 = (typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext)
        || typeof gl.texStorage2D === "function";

    var vertElem = document.getElementById( vertexShaderId );
    if ( !vertElem ) { 
        alert( "Unable to load vertex shader " + vertexShaderId );
        return -1;
    }
    else {
        var vertexSource = vertElem.textContent;
        if (vertexSource.indexOf("#version 300 es") !== -1 && !isWebGL2) {
            var vmsg = "Vertex shader " + vertexShaderId + " uses #version 300 es, but the current context is not WebGL2.";
            console.error(vmsg);
            alert(vmsg);
            return -1;
        }
        vertShdr = gl.createShader( gl.VERTEX_SHADER );
        gl.shaderSource( vertShdr, vertexSource );
        gl.compileShader( vertShdr );
        if ( !gl.getShaderParameter(vertShdr, gl.COMPILE_STATUS) ) {
            var msg = "Vertex shader " + vertexShaderId + " failed to compile. The error log is:"
        	+ "<pre>" + gl.getShaderInfoLog( vertShdr ) + "</pre>";
            console.error(msg);
            alert( msg );
            return -1;
        }
    }

    var fragElem = document.getElementById( fragmentShaderId );
    if ( !fragElem ) { 
        alert( "Unable to load fragment shader " + fragmentShaderId );
        return -1;
    }
    else {
        var fragmentSource = fragElem.textContent;
        if (fragmentSource.indexOf("#version 300 es") !== -1 && !isWebGL2) {
            var fmsg = "Fragment shader " + fragmentShaderId + " uses #version 300 es, but the current context is not WebGL2.";
            console.error(fmsg);
            alert(fmsg);
            return -1;
        }
        fragShdr = gl.createShader( gl.FRAGMENT_SHADER );
        gl.shaderSource( fragShdr, fragmentSource );
        gl.compileShader( fragShdr );
        if ( !gl.getShaderParameter(fragShdr, gl.COMPILE_STATUS) ) {
            var msg = "Fragment shader " + fragmentShaderId + " failed to compile. The error log is:"
        	+ "<pre>" + gl.getShaderInfoLog( fragShdr ) + "</pre>";
            console.error(msg);
            alert( msg );
            return -1;
        }
    }

    var program = gl.createProgram();
    gl.attachShader( program, vertShdr );
    gl.attachShader( program, fragShdr );
    gl.linkProgram( program );
    
    if ( !gl.getProgramParameter(program, gl.LINK_STATUS) ) {
        var msg = "Shader program failed to link.  The error log is:"
            + "<pre>" + gl.getProgramInfoLog( program ) + "</pre>";
        console.error(msg);
        alert( msg );
        return -1;
    }

    return program;
}
