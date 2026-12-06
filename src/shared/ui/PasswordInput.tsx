'use client';
import { messages } from "../i18n/translations";
import React,{useState} from 'react';
import {Eye,EyeOff} from 'lucide-react';
import {usePreferences} from '../../features/preferences/preferences';
export default function PasswordInput(props:Omit<React.InputHTMLAttributes<HTMLInputElement>,'type'>){const [visible,setVisible]=useState(false);const {t}=usePreferences();return <span className="password-input"><input {...props} type={visible?'text':'password'}/><button type="button" className="icon-button" aria-label={t(visible?messages.hidePassword:messages.showPassword)} aria-pressed={visible} onClick={e=>{e.preventDefault();setVisible(v=>!v)}}>{visible?<EyeOff size={18}/>:<Eye size={18}/>}</button></span>}
