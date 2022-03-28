var groupIdincrement = 0;
var activeIDColor = -1;
var allGroupColors = Array();

function initGrouplist(gl){
	//var buttonNewGroup = document.getElementById("newGroup");
	//buttonNewGroup.onclick = addGroupToList;
	addGroupToList();
	addGroupToList();
	addGroupToList();
	addGroupToList();
	addGroupColorsToTexture(gl, 0, allGroupColors);
	//buttonNewGroup.textContent = "add New";
}

function addGroupToList(){
	var groupList = document.getElementById("grouplist");
	var li = document.createElement("li");
	var liid = Math.max( groupList.getElementsByTagName("li").length,groupIdincrement);
	groupIdincrement++;
	li.id = liid;
	var color = generateColor(liid)
	allGroupColors[liid] = color;
	li.innerText = 'Segment '+liid;
	li.style.border = "solid 2px rgb("+color[0]+","+color[1]+","+color[2]+")";
	var removeButton = document.createElement("button");
	removeButton.textContent = "Isolér";
	removeButton.onclick = removeGroup;
	li.appendChild(removeButton);
	li.onclick = toggleGroup;
	groupList.append(li);
}

function removeGroup(event){console.log(event);
	event.cancelBubble = true;
	var groupList = document.getElementById("grouplist");
	var li = document.getElementById(event.srcElement.parentElement.id);
	groupList.removeChild(li);
};

function updateListElement(){
	var li = document.getElementById(id);
	
}

function toggleGroup(event){
	event.cancelBubble = true;
	var li = document.getElementById(event.srcElement.id);
	if(li === null || li.tagName !== "LI") return;
	if( !li.classList.contains('active') ){
		var groupList = document.getElementById("grouplist");
		for (let item of groupList.getElementsByTagName("li")) {
			item.classList.remove('active');
			item.style.backgroundColor = "white";
		};
		li.classList.add('active');
		var color = allGroupColors[li.id];
		li.style.backgroundColor = "rgb("+color[0]+","+color[1]+","+color[2]+")";
		activeIDColor = li.id;
	} else {
		li.classList.remove('active');
		li.style.backgroundColor = "white";
		activeIDColor = -1;
	}
}

function generateColor(id){
	const color = (new KolorWheel([id*71,50,50])).getRgb();
	color.push(255);
	return color;
}

function addGroupColorsToTexture(gl, groupColorIdStart, groupColors){
	gl.activeTexture(gl.TEXTURE0);
	groupColor = Uint8Array.from(groupColors.flat());
	gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, groupColorIdStart, 1, groupColors.length, gl.RGBA, gl.UNSIGNED_BYTE, Uint8Array.from(groupColors.flat()));
}

