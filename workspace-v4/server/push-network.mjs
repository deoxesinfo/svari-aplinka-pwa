// Fixed, redacted failure classes. Never return exception messages, URLs or response headers.
export function blockedRedirect(response){return response?.redirected===true||response?.type==="opaqueredirect"||(Number.isInteger(response?.status)&&response.status>=300&&response.status<400);}
export function networkFailure(error,timedOut=false){
 if(timedOut||error?.name==="AbortError"||error?.name==="TimeoutError")return "PUSH_TIMEOUT";
 const code=typeof error?.cause?.code==="string"?error.cause.code:typeof error?.code==="string"?error.code:"";
 const message=typeof error?.message==="string"?error.message.slice(0,512):"";
 if(/^(ETIMEDOUT|UND_ERR_CONNECT_TIMEOUT)$/.test(code))return "PUSH_TIMEOUT";
 if(/^(ENOTFOUND|EAI_AGAIN|ENODATA)$/.test(code)||/\b(DNS (lookup|resolution) failed|could not resolve host)\b/i.test(message))return "PUSH_NETWORK_DNS";
 if(/^(ERR_TLS_[A-Z_]+|CERT_HAS_EXPIRED|UNABLE_TO_VERIFY_LEAF_SIGNATURE|DEPTH_ZERO_SELF_SIGNED_CERT|SELF_SIGNED_CERT_IN_CHAIN)$/.test(code)||/\b(TLS handshake failed|SSL handshake failed|certificate verification failed)\b/i.test(message))return "PUSH_NETWORK_TLS";
 if(/^(ECONNRESET|ECONNREFUSED|EPIPE|ENETUNREACH|EHOSTUNREACH|UND_ERR_SOCKET)$/.test(code)||/\b(connection (reset|refused)|network is unreachable)\b/i.test(message))return "PUSH_NETWORK_CONNECTION";
 if(error?.name==="TypeError")return "PUSH_NETWORK_TYPE_ERROR";
 return "PUSH_NETWORK_FAILED";
}
