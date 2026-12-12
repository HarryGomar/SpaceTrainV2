// The letters describe a direction in comparisons. They never label the viewer's personality.
export const typeAxes = [
  {name:'Subject',tone:'#986a83', poles:['I','N'], keys:['intimate-figures','landscape'],
    question:'Would the landscape still appeal if the figure stepped closer?'},
  {name:'Space',tone:'#55759a', poles:['D','O'], keys:['layered-space','open-expanse'],
    question:'Does your eye follow a path into the distance or linger on a broad field of sky?'},
  {name:'Surface',tone:'#477d7d', poles:['P','B'], keys:['precise-rendering','visible-paint-marks'],
    question:'Step back until the strokes merge. Does the image gain anything?'},
  {name:'Colour',tone:'#786095', poles:['V','M'], keys:['chroma'],
    question:'Would a quieter palette change what you like about the scene?'}
];
export const poles = {
  I:{label:'Intimate figures',short:'Figures',phrase:'a figure close enough to meet your gaze'},
  N:{label:'Natural settings',short:'Nature',phrase:'a place shaped by land, plants or water'},
  D:{label:'Layers of depth',short:'Depth',phrase:'a route from foreground to distance'},
  O:{label:'Open space',short:'Openness',phrase:'an expanse with room for the eye to rest'},
  P:{label:'Precise edges',short:'Precision',phrase:'a contour you can follow precisely'},
  B:{label:'Visible brushwork',short:'Brushwork',phrase:'marks that show the movement of a brush'},
  V:{label:'Vivid colour',short:'Vivid',phrase:'a strong note of colour'},
  M:{label:'Muted colour',short:'Muted',phrase:'subtle shifts between restrained colours'}
};

// Sixteen editorial portraits. The pairings in the gallery are illustrations.
// A personal reading always uses the viewer's own rated works as evidence.
const profiles = [
  ["IDPV","The Stage Director","#9c503e","You like a figure to stand out in a busy room. Strong colour and crisp edges help you follow the action into the background.","Which colour connects the figure to the rest of the scene?"],
  ["IDPM","The Witness","#795c7b","You like a portrait to give you a few clues about the sitter. A glimpse of the next room can tell you why someone is sitting alone.","What can you see beyond the sitter?"],
  ["IDBV","The Dramatist","#b04942","You like bold brushwork that carries a gesture beyond the figure. A sweep of red across a wall can make the whole room feel tense.","Where else in the room can you see the colour of the figure?"],
  ["IDBM","The Novelist","#775a48","You’re drawn to the way a figure occupies a room. A hand gripping a chair can give away a feeling that’s hard to read in a loosely painted face.","What does the room tell you about the person in it?"],
  ["IOPV","The Icon Maker","#976c26","You like a strong outline against a simple background. A brightly coloured coat can make a pose easy to recognise from across the room.","Cover the face. How much can you tell from the pose?"],
  ["IOPM","The Miniaturist","#526e67","You notice small, precise details in a portrait. Muted colours and an empty background make a folded cuff or a handwritten line easier to spot.","What is the smallest detail you would miss?"],
  ["IOBV","The Expressionist","#a54e72","You like figures painted with broad strokes and strong colour. With plenty of space around a body, the angle of an arm can suggest movement.","Which stroke gives the figure its sense of movement?"],
  ["IOBM","The Silhouettist","#65658b","You like a figure against a quiet background. Loose strokes and similar shades can make parts of the outline almost disappear.","Where does the outline fade into the background?"],
  ["NDPV","The Cartographer","#426d98","You like landscapes you can follow into the distance. Strong colours separate the fields, paths and hills, and the edges stay clear as you look further back.","Which landmarks lead you towards the horizon?"],
  ["NDPM","The Surveyor","#686e50","You like distant views in muted colours. The edge of a hill or a line of trees helps you judge how far away the next ridge is.","How many layers can you count before the horizon?"],
  ["NDBV","The Wayfarer","#427453","Your favourite landscapes tend to give you a way in. You can follow patches of colour from the nearest branches to the hills in the distance.","Which change of colour gives you the strongest sense of distance?"],
  ["NDBM","The Tonalist","#685d7e","You like landscapes where distance comes from small changes in tone. Loose brushwork lets a far bank or hillside fade into mist.","Where do the distant shapes begin to blur?"],
  ["NOPV","The Printmaker","#96602e","You like natural shapes that stand out against open space. A crisp outline and a few strong colours make a leaf or a headland easy to recognise.","Which shapes would you keep if you could use only three colours?"],
  ["NOPM","The Minimalist","#676453","You like landscapes drawn with very few lines. A single dark line across a pale field can be enough to suggest the shore.","How much of the scene could you cover and still recognise the place?"],
  ["NOBV","The Colourist","#895388","What looks like a single stretch of blue from across the room might be a dozen colours up close. You like being able to pick out the individual strokes.","Which two colours blend together as you step back?"],
  ["NOBM","The Atmospheric Painter","#397379","You like open views with soft colours and few hard edges. Loose brushwork can make it difficult to tell where the water ends and a reflection begins.","Can you tell which marks are reflections?"]
];
export const tasteTypes=profiles.map(([code,title,colour,description,prompt])=>({code,title,colour,description,prompt}));
export const matchingTypes=code=>tasteTypes.filter(t=>[...code].every((l,j)=>l==='·'||t.code[j]===l));
export const typeForCode=code=>tasteTypes.find(t=>t.code===code);
export const changePole=(code,i,letter)=>code.slice(0,i)+letter+code.slice(i+1);
export function coordinates(values,measures) {
  return typeAxes.map(({keys:[a,b]})=>{
    if(!b)return Number.isFinite(measures?.[a]) ? 2*measures[a]-1 : null;
    return [0,1].includes(values?.[a]) && [0,1].includes(values?.[b]) ? values[a]-values[b] : null;
  });
}
