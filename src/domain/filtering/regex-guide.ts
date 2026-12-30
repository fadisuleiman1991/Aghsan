import { messages as m } from "../../shared/i18n/translations";

// Only syntax verified against the RE2JS flags used by compileFilter.
// Every displayed code is a complete, executable example, not RegExp pseudocode.
export const regexHelpGroups = [
  { title:m.regexGuideLiteral, rows:[
    {label:m.regexGuideLiteralMatch, patterns:["Java"]},
    {label:m.regexGuideEscapeLiteral, patterns:[String.raw`a\.b`,String.raw`\*\?\[\]`]},
    {label:m.regexGuideQuote, patterns:[String.raw`\Q[a-z]\E`]},
  ]},
  { title:m.regexGuideCharacters, rows:[
    {label:m.regexGuideDot, patterns:["."]},
    {label:m.regexGuideSet, patterns:["[abc]","[a-z]","[^0-9]"]},
    {label:m.regexGuideShorthand, patterns:[String.raw`\d`,String.raw`\D`,String.raw`\s`,String.raw`\S`,String.raw`\w`,String.raw`\W`]},
    {label:m.regexGuidePosix, patterns:["alnum","alpha","ascii","blank","cntrl","digit","graph","lower","print","punct","space","upper","word","xdigit","^alpha"].map(name=>"[[:"+name+":]]")},
    {label:m.regexGuideUnicode, patterns:[...["L","M","N","P","S","Z","C","Lu","Nd","Arabic","Latin","Greek","Alphabetic","Emoji"].map(name=>String.raw`\p{`+name+"}"),String.raw`\pL`,String.raw`\P{L}`,String.raw`\p{^Greek}`]},
  ]},
  { title:m.regexGuideQuantifiers, rows:[
    {label:m.regexGuideSimpleRepetition, patterns:["a*","a+","a?"]},
    {label:m.regexGuideCounted, patterns:["a{3}","a{2,}","a{2,4}"]},
    {label:m.regexGuideLazy, patterns:["a*?","a+?","a??","a{3}?","a{2,}?","a{2,4}?"]},
  ]},
  { title:m.regexGuideGrouping, rows:[
    {label:m.regexGuideAlternation, patterns:["Java|Python","^(Java|Python)$"]},
    {label:m.regexGuideCapture, patterns:["(ab)","(?:ab)","(?P<word>ab)","(?<word>ab)"]},
  ]},
  { title:m.regexGuideAnchors, rows:[
    {label:m.regexGuideStartEnd, patterns:["^Java","Java$","^Java$"]},
    {label:m.regexGuideAbsolute, patterns:[String.raw`\AJava\z`]},
    {label:m.regexGuideBoundary, patterns:[String.raw`\bword\b`,String.raw`\Bword`]},
  ]},
  { title:m.regexGuideFlags, rows:[
    {label:m.regexGuideIgnoreCase, patterns:["(?i)Java"]},
    {label:m.regexGuideMultiline, patterns:["(?m)^Java$"]},
    {label:m.regexGuideDotall, patterns:["(?s)a.b"]},
    {label:m.regexGuideUngreedy, patterns:["(?U)a+"]},
    {label:m.regexGuideFlagScope, patterns:["(?im)^Java$","(?-i)Java","(?i:Java)","(?im-sU:Java)"]},
  ]},
  { title:m.regexGuideEscapes, rows:[
    {label:m.regexGuideControls, patterns:[String.raw`\n`,String.raw`\t`,String.raw`\r`,String.raw`\a`,String.raw`\f`,String.raw`\v`]},
    {label:m.regexGuideCodepoints, patterns:[String.raw`\x41`,String.raw`\x{1F600}`,String.raw`\101`,String.raw`\0`]},
  ]},
] as const;
