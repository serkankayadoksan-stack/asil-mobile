/* Versioned, device-local consent. Unknown/malformed values never grant permission. */
(function(root){
 'use strict';
 const KEY='denge.prefs',FIELD='asilCloudConsent',VERSION=1;
 function parse(raw){if(raw===null)return {};const v=JSON.parse(raw);if(!v||typeof v!=='object'||Array.isArray(v))throw Error('invalid_preferences');return v;}
 function state(storage){try{const v=parse(storage.getItem(KEY))[FIELD];return v&&v.version===VERSION&&['granted','denied'].includes(v.choice)?v.choice:'unknown';}catch{return 'unknown';}}
 function set(storage,choice){if(!['granted','denied'].includes(choice))return false;try{const v=parse(storage.getItem(KEY));v[FIELD]={version:VERSION,choice};storage.setItem(KEY,JSON.stringify(v));return state(storage)===choice;}catch{return false;}}
 // All existing preference writes preserve the latest consent (including revocation in another tab).
 function merge(storage,value){const v=parse(storage.getItem(KEY));const next={...value};if(Object.hasOwn(v,FIELD))next[FIELD]=v[FIELD];else delete next[FIELD];return next;}
 Object.defineProperty(root,'ASILConsent',{value:Object.freeze({KEY,FIELD,VERSION,state,set,merge}),writable:false,configurable:false});
})(globalThis);
