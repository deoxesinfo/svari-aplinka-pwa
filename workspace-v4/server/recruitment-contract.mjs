export function validateLinkCommand(c){
 if(!c||typeof c!=="object"||Array.isArray(c)||!["create","delete","restore","purge","deletePermanent","activate","deactivate","rename"].includes(c.action))throw Error("LINK_COMMAND_INVALID");
 if(c.action==="rename"){if(Object.keys(c).sort().join(",")!=="action,expectedTitle,id,title"||typeof c.id!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(c.id)||typeof c.title!=="string"||!c.title.trim()||c.title.trim().length>200||/[\u0000-\u001f\u007f]/.test(c.title)||typeof c.expectedTitle!=="string"||c.expectedTitle.length>200)throw Error("LINK_COMMAND_INVALID");return {...c,title:c.title.trim()};}
 if(c.action!=="create"){if(Object.keys(c).sort().join(",")!==(["purge","deletePermanent"].includes(c.action)?"action,confirmed,id":"action,id")||["purge","deletePermanent"].includes(c.action)&&c.confirmed!==true||typeof c.id!=="string"||!/^[A-Za-z0-9_-]{1,128}$/.test(c.id))throw Error("LINK_COMMAND_INVALID");return c;}
 if(Object.keys(c).sort().join(",")!=="action,data"||!c.data||typeof c.data!=="object"||Array.isArray(c.data)||Object.keys(c.data).some(k=>!["title","url","notes"].includes(k)))throw Error("LINK_COMMAND_INVALID");
 const {title,url,notes=""}=c.data;
 if(typeof title!=="string"||!title.trim()||title.trim().length>200||typeof url!=="string"||url.length>2048||typeof notes!=="string"||notes.length>5000)throw Error("LINK_COMMAND_INVALID");
 // Reject credentials and non-HTTPS; URL normalization happens in the server handler.
 if(!/^https:\/\/[^/\s?#]+/i.test(url)||/[\u0000-\u0020\\]/.test(url)||/^https:\/\/[^/?#]*@/i.test(url))throw Error("LINK_URL_INVALID");
 return {action:"create",data:{title:title.trim(),url,notes:notes.trim()}};
}
