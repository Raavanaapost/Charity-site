const U={email:'kumar.demo@example.com',confirmedAt:'2026-11-23',user_metadata:{full_name:'Kumar'},userMetadata:{full_name:'Kumar'},name:'Kumar'};
const on=()=>{try{return localStorage.getItem('demo-in')==='1'}catch(e){return false}};
export async function getUser(){return on()?U:null}
export async function login(){localStorage.setItem('demo-in','1');return U}
export async function signup(e,p,m){localStorage.setItem('demo-in','1');if(m&&m.full_name){U.name=m.full_name;U.user_metadata.full_name=m.full_name}return U}
export async function getSettings(){return {disableSignup:false,providers:{google:true,email:true}}}
export async function handleAuthCallback(){return null}
export async function logout(){localStorage.removeItem('demo-in')}
export function oauthLogin(){}
export async function updateUser(){return U}
export async function confirmEmail(){return U}
export async function requestPasswordRecovery(){}
export async function recoverPassword(){}
