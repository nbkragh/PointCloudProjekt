import math
import os, os.path
import random
import json
import sys
import colorsys


# simple version for working with CWD
folder = "model\distribute\lobby_1\Annotations"

newfolder = os.path.join(folder,"output")
if not os.path.exists(newfolder):
	print('creating', newfolder)
	os.mkdir(newfolder)
outputtxt = os.path.join(newfolder, 'test.txt')

segmentid = 1
segmentdict = {}
segmentdict[0] = {'name': 'no annotation', 'color':[0.0,0.0,0.0]}
segmentfile = os.path.join(newfolder, 'annotations.json')
packagedict = {}
MINCoord = [math.inf,math.inf,math.inf]
MAXCoord = [-math.inf,-math.inf,-math.inf]
def setMINMAX(coordinates):
	for i in range(3):
		if coordinates[i] < MINCoord[i]:
			MINCoord[i] = coordinates[i]
		if coordinates[i] > MAXCoord[i]:
			MAXCoord[i] = coordinates[i]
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
print("number of points:", len(totallines), "MIN:", MINCoord,"MAX:",MAXCoord)
shuffledtotallines = totallines.copy()
random.shuffle(shuffledtotallines)
for i in range(5):
		print(totallines[i])
		print(sys.getsizeof(totallines[i]))
		print(shuffledtotallines[i])
		print('-------------------------------------')

print('type of line', type(totallines[0]),'length of line ',len(totallines[0]),'size of line',sys.getsizeof(totallines[0]))
outputsize = 0
outputfilenumber = 0
outputfilelinenumber = 0
currentfile = outputtxt
outputfile = open(currentfile.replace('.txt', '_'+str(outputfilenumber) + '.txt'),'ab')
print (len(shuffledtotallines[0]))
for line in shuffledtotallines:
	outputfile.write(line)
	outputsize += len(line)
	outputfilelinenumber += 1
	if outputsize+64 > MAXBYTESIZE:
		outputfile.close()
		outputfilenumber += 1
		currentfile = outputtxt
		outputfile = open(currentfile.replace('.txt', '_'+str(outputfilenumber) + '.txt'),'ab')
		print(outputfilenumber, outputsize, outputfilelinenumber)
		outputsize = 0
		outputfilelinenumber = 0
outputfile.close()
print(segmentdict)
with open(segmentfile, "w") as jsonfile:
	jsonfile.write(json.dumps(segmentdict,indent=4))



	

""""
aggregate = open(aggregatetxt,'w')
aggregate.write(''.join(totallines))
aggregate.close()

aggregate = open(aggregatetxt,'r')
aggregatelines = aggregate.readlines()

# Data to be written
dictionary ={
	"name" : "sathiyajith",
	"rollno" : 56,
	"cgpa" : 8.6,
	"phonenumber" : "9976770500"
}
  
# Serializing json 
json_object = json.dumps(dictionary, indent = 4)
  
# Writing to sample.json
with open("sample.json", "w") as outfile:
	outfile.write(json_object)

"""
""" with open("model\distribute\conferenceRoom_1.txt", "r") as f:
	buff = []
	i = 0
	fileNumber = 0
	for line in f:
		if line.strip():  #skips the empty lines
		   buff.append(line)
		if  i % 5000 == 0 and i > 1000000:
			print(i)
			output = open('model/distribute/SPLITconfRooms%d.txt' % fileNumber,'w')
			output.write(''.join(buff))
			output.close()
			fileNumber += 1
			buff = [] #buffer reset 
		i+=1 

with open(path, mode) as f:
  line = f.readline()
  while line:
	f.tell() #returns the location of the next line
	line = f.readline()

"""        




#aggregate.close()

#os.remove(aggregatetxt)
