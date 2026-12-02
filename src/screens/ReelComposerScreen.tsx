import React, { useEffect, useRef, useState } from 'react';
import { Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Video from 'react-native-video';
import { BottomBar, Button, Empty, Field, Notice, Screen } from '../components/ui';
import { CaptureActions } from '../components/CameraStudio';
import { useResource } from '../hooks/useResource';
import { fetchMyStories } from '../services/stories';
import { api, errorMessage } from '../services/api';
import { useAppSelector } from '../store';
import type { LocalFile } from '../types';
import type { RootStackParamList } from '../navigation/types';
import { colors, radius, shadow, space, type } from '../theme';
export function ReelComposerScreen({navigation}:NativeStackScreenProps<RootStackParamList,'ReelComposer'>) {
 const user=useAppSelector(state=>state.session.user);
 const focused=useIsFocused();
 const [title,setTitle]=useState('');
 const [caption,setCaption]=useState('');
 const [file,setFile]=useState<LocalFile|null>(null);
 const [url,setUrl]=useState('');
 const [mode,setMode]=useState<'upload'|'import'>('upload');
 const [tag,setTag]=useState('impact');
 const [error,setError]=useState('');
 const [success,setSuccess]=useState('');
 const [busy,setBusy]=useState(false);
 const locked=useRef(false);
 const mine=useResource(fetchMyStories,Boolean(user));
 useEffect(()=>navigation.addListener('beforeRemove',event=>{
  if(locked.current){event.preventDefault();return;}
  if(!title.trim() && !caption.trim() && !file && !url.trim()) return;
  event.preventDefault();
  Alert.alert('Leave this story?','Your unfinished story will be discarded.',[
   {text:'Keep editing',style:'cancel'},
   {text:'Discard',style:'destructive',onPress:()=>navigation.dispatch(event.data.action)},
  ]);
 }),[navigation,title,caption,file,url]);
 if(!user)return <Screen title="Share a story"><Empty icon="video-plus-outline" title="Your story belongs here" body="Sign in to share the difference your community makes." action="Sign in" onAction={()=>navigation.navigate('Login',{intent:'story'})}/></Screen>;
 const publish=async()=>{
  if(locked.current)return;
  setError('');setSuccess('');
  if(!title.trim()){setError('Give your story a short title.');return;}
  if(mode==='upload'&&!file){setError('Add a photo or video first.');return;}
  if(mode==='import'&&!/^https:\/\//i.test(url.trim())){setError('Paste a secure TikTok, Instagram or YouTube link.');return;}
  locked.current=true;setBusy(true);
  try{
   let message='Your story was submitted for review. It will appear in the community after approval.';
   if(mode==='import'){
    const {data}=await api.post('/gallery/import',{url:url.trim(),title:title.trim(),caption:caption.trim(),tags:[tag]});
    message=data.message || message;
   }else{
    const body=new FormData();
    body.append('title',title.trim());body.append('caption',caption.trim());body.append('tags',JSON.stringify([tag]));
    body.append('kind',file!.type.startsWith('video/')?'reel':'photo');
    body.append('media',file as unknown as Blob);
    body.append('socialPosting',JSON.stringify({facebook:false,instagram:false,tiktok:false,twitter:false,autoPostOnPublish:false}));
    body.append('crossPost',JSON.stringify({facebook:false,instagram:false,tiktok:false,youtube:false}));
    await api.post('/gallery',body,{headers:{'Content-Type':'multipart/form-data'}});
   }
   setTitle('');setCaption('');setFile(null);setUrl('');setSuccess(message);mine.reload();
  }catch(reason){setError(errorMessage(reason,'Your story could not be submitted. Your draft is still here.'));}
  finally{locked.current=false;setBusy(false);}
 };
 return <Screen title="Share a story" footer={<BottomBar><Button label="Submit for review" icon="send" onPress={publish} loading={busy}/></BottomBar>}><View style={s.pad}>
  <Text style={s.eyebrow}>The difference, through your eyes</Text><Text style={s.title}>Share your story</Text><Text style={s.body}>A project taking shape. A volunteer lending a hand. A purchase doing good.</Text>
  {error?<Notice text={error}/>:null}{success?<Notice text={success} tone="ok"/>:null}
  <View style={s.row}>{(['upload','import'] as const).map(value=><Pressable key={value} disabled={busy} accessibilityRole="tab" accessibilityState={{selected:mode===value}} onPress={()=>setMode(value)} style={[s.tab,mode===value&&s.selected]}><Text style={s.tabText}>{value==='upload'?'Photo or video':'Import a link'}</Text></Pressable>)}</View>
  <View pointerEvents={busy?'none':'auto'} style={s.card}>
   <Text style={s.step}>1 · Add your moment</Text>
   {mode==='upload'?<>
    {file?.type.startsWith('image/')?<Image source={{uri:file.uri}} style={s.preview} resizeMode="contain"/>:file?<Video source={{uri:file.uri}} style={s.preview} paused={!focused} controls resizeMode="contain" playInBackground={false} playWhenInactive={false}/>:null}
    <CaptureActions onPhoto={setFile} onVideo={setFile}/>
    {file?<><Text style={s.body}>{file.name}</Text><Button label="Remove media" tone="ghost" onPress={()=>setFile(null)}/></>:<Text style={s.body}>Choose a photo or video, or capture one now. Upload limit: 100 MB.</Text>}
   </>:<><Field label="Video link" value={url} onChangeText={setUrl} placeholder="https://…"/><Text style={s.body}>Import a TikTok, Instagram or YouTube story you have permission to share.</Text></>}
  </View>
  <View pointerEvents={busy?'none':'auto'} style={s.card}><Text style={s.step}>2 · Tell the story</Text>
   <Field label="Story title" value={title} onChangeText={value=>setTitle(value.slice(0,140))} placeholder="What did your community make possible?"/>
   <Field label="Caption" value={caption} onChangeText={value=>setCaption(value.slice(0,2000))} multiline placeholder="Tell people what happened and why it matters."/>
   <View style={s.row}>{['impact','community','product'].map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:tag===value}} onPress={()=>setTag(value)} style={[s.tab,tag===value&&s.selected]}><Text style={s.tabText}>{value}</Text></Pressable>)}</View>
  </View>
  <Text style={s.body}>Reviewed before publishing. Please get permission from anyone featured. This upload will not automatically post to your social accounts.</Text>
  <Button label="Explore community stories" tone="ghost" onPress={()=>navigation.navigate('Reels')}/>
  <Text style={s.subtitle}>Your stories</Text>
  {mine.error?<><Notice text={mine.error}/><Button label="Retry your stories" onPress={mine.reload}/></>:null}
  {!mine.loading&&!mine.error&&!mine.data?.length?<Text style={s.body}>Your submitted stories and review status will appear here.</Text>:null}
  {(mine.data || []).map(item=><View style={s.card} key={item._id || item.slug}><Text style={s.step}>{item.title}</Text><Text style={s.body}>{(item.status || 'pending_review').replace(/_/g,' ')}</Text>
   {item.status==='published'?<Button label="View story" tone="ghost" onPress={()=>navigation.navigate('Reels',{item:item.slug})}/>:null}
   <Button label="Delete story" tone="ghost" disabled={busy} onPress={()=>Alert.alert('Delete this story?','This removes your story from Angelpage.',[{text:'Keep story',style:'cancel'},{text:'Delete',style:'destructive',onPress:async()=>{
    if(locked.current)return;locked.current=true;setBusy(true);
    try{await api.delete('/gallery/'+encodeURIComponent(String(item._id)));mine.reload();}
    catch(reason){setError(errorMessage(reason,'The story could not be deleted.'));}
    finally{locked.current=false;setBusy(false);}
   }}])}/>
  </View>)}
 </View></Screen>;
}
const s=StyleSheet.create({
 pad:{paddingHorizontal:space.screen,paddingTop:4,gap:14},eyebrow:{...type.eyebrow},
 title:{...type.display},subtitle:{...type.h1,marginTop:18},
 body:{...type.small,color:colors.body},row:{flexDirection:'row',flexWrap:'wrap',gap:8},
 tab:{minHeight:42,paddingHorizontal:16,justifyContent:'center',borderRadius:radius.pill,borderWidth:1,borderColor:colors.line,backgroundColor:colors.white},
 selected:{backgroundColor:colors.primarySoft,borderColor:colors.primaryLine},tabText:{...type.smallStrong,color:colors.primary,textTransform:'capitalize'},
 card:{padding:18,gap:14,borderRadius:radius.lg,backgroundColor:colors.white,...shadow.card},
 step:{...type.h3},preview:{width:'100%',height:280,borderRadius:radius.lg,backgroundColor:colors.ink},
});
