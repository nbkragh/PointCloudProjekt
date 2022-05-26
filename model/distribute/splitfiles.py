import math
import os, os.path
import random
import json
import shutil
import colorsys

packageslistdestination = "model\distribute\packageslist.json"
if os.path.exists(packageslistdestination):
	os.remove(packageslistdestination)
packagedict = {	"started" : False, "numberOffiles" : 10, "files" : []}
MINCoord = [math.inf,math.inf,math.inf]
MAXCoord = [-math.inf,-math.inf,-math.inf]
def setMINMAX(coordinates):
	for i in range(3):
		if coordinates[i] < MINCoord[i]:
			MINCoord[i] = coordinates[i]
		if coordinates[i] > MAXCoord[i]:
			MAXCoord[i] = coordinates[i]

# simple version for working with CWD
folder = "model\distribute\lobby_1\Annotations"

newfolder = os.path.join(folder,"output")
if os.path.exists(newfolder):
	shutil.rmtree(newfolder)
if not os.path.exists(newfolder):
	print('creating', newfolder)
	os.mkdir(newfolder)
outputtxt = os.path.join(newfolder, 'test.txt')

segmentid = 1
segmentdict = {}
segmentdict[0] = {'name': 'no annotation', 'color':[0.0,0.0,0.0]}
segmentfile = os.path.join(newfolder, 'annotations.json')

MAXBYTESIZE = 1024 * 1024

filesinfolder = [name for name in os.listdir(folder) if os.path.isfile(os.path.join(folder, name)) and name.endswith('.txt')]
print('files in folder: '+str(len(filesinfolder)))
#print(sum(1 for line in open(filesinfolder[1])))
# path joining version for other paths
totallines = []
for file in filesinfolder: 
	linenumber = 1
	color = list(colorsys.hls_to_rgb(segmentid*71/len(filesinfolder),0.5,0.7))
	color[0] = round(color[0], 3)
	color[1] = round(color[1], 3)
	color[2] = round(color[2], 3)
	segmentdict[segmentid] = {'name':file.replace('.txt', ''), 'color':color}
	filetext = open(os.path.join(folder, file), 'rb')
	line = filetext.readline()
	while(line):
		#line = line.replace('\n'.encode(), ().encode()).decode()
		words = line.split()
		words[3] = str(round(float(words[3])/255,3))
		words[4] = str(round(float(words[4])/255,3))
		words[5] = str(round(float(words[5])/255,3))
		words.append(' '+str(segmentid) + '\n')
		setMINMAX([float(words[0]),float(words[1]),float(words[2])])
		newstring = (words[0].decode()+' '+words[1].decode()+' '+words[2].decode()+' '+words[3]+' '+words[4]+' '+words[5]+' '+words[6]).encode()       
		totallines.append(newstring)
		linenumber += 1
		line = filetext.readline() 
	print(file,linenumber, str(segmentid))
	segmentid += 1
	filetext.close()
shuffledtotallines = totallines.copy()
random.shuffle(shuffledtotallines)
""" 
for i in range(5):
		print(totallines[i])
		print(sys.getsizeof(totallines[i]))
		print(shuffledtotallines[i])
		print('-------------------------------------')

print('type of line', type(totallines[0]),'length of line ',len(totallines[0]),'size of line',sys.getsizeof(totallines[0]))
 """
outputsize = 0
outputfilenumber = 0
outputfilelinenumber = 0
currentfile = outputtxt
outputfile = open(currentfile.replace('.txt', '_'+str(outputfilenumber) + '.txt'),'ab')
for line in shuffledtotallines:
	outputfile.write(line.replace('\n'.encode(), (' '+str(outputfilelinenumber)+'\n').encode()))
	outputsize += len(line)
	outputfilelinenumber += 1
	if outputsize+64 > MAXBYTESIZE:
		outputfile.close()
		packagedict["files"].append( {"name":'test_'+str(outputfilenumber) + '.txt'})
		outputfilenumber += 1
		currentfile = outputtxt
		outputfile = open(currentfile.replace('.txt', '_'+str(outputfilenumber) + '.txt'),'ab')
		print(outputfilenumber, outputsize, outputfilelinenumber)
		outputsize = 0
		outputfilelinenumber = 0
outputfile.close()
with open(segmentfile, "w") as jsonfile:
	jsonfile.write(json.dumps(segmentdict,indent=4))
packagedict['min'] = MINCoord
packagedict['max'] = MAXCoord
print("number of points:", len(totallines), "MIN:", MINCoord,"MAX:",MAXCoord)
print(packagedict)
with open(packageslistdestination,"w") as jsonfile:
	jsonfile.write(json.dumps(packagedict,indent=4))

