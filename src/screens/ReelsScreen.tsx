import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, FlatList, Image, Linking, Pressable, Share, StyleSheet, Text, View, type ViewToken } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Video from 'react-native-video';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useResource } from '../hooks/useResource';
import { fetchStory, fetchStoryPage } from '../services/stories';
import { isExternalStory, isVideoStory, safeMediaUrl, storyAuthor, storyPoster, storyUrl, type Story } from '../lib/stories';
import { useAppSelector } from '../store';
import { errorMessage } from '../services/api';
import { Button, Empty, Notice, Screen } from '../components/ui';
import type { RootStackParamList } from '../navigation/types';
function Media({ story, active, muted, paused }: { story: Story; active: boolean; muted: boolean; paused: boolean }) {
 const [failed, setFailed] = useState(false);
 const [buffering, setBuffering] = useState(true);
 const [retry, setRetry] = useState(0);
 if (failed) return <View style={s.mediaState}><Text style={s.white}>This media could not load.</Text><Button label="Try media again" tone="ghost" onPress={()=>{setFailed(false);setBuffering(true);setRetry(x=>x+1);}}/></View>;
 if (isVideoStory(story) && active && safeMediaUrl(story.media?.url)) return <>
  <Video key={retry} source={{uri:story.media!.url!}} style={s.media} resizeMode="contain" repeat
   paused={paused} muted={muted} playInBackground={false} playWhenInactive={false}
   onLoad={()=>setBuffering(false)} onBuffer={event=>setBuffering(event.isBuffering)} onError={()=>setFailed(true)}/>
  {buffering ? <View pointerEvents="none" style={s.mediaState}><ActivityIndicator color="#FFFFFF"/></View> : null}
 </>;
 const poster=storyPoster(story);
 return poster ? <Image source={{uri:poster}} style={s.media} resizeMode="contain" onError={()=>setFailed(true)}/> :
  <View style={s.mediaState}><Icon name={isExternalStory(story)?'open-in-new':'play-circle-outline'} size={64} color="#FFFFFF"/></View>;
}
export function ReelsScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList,'Reels'>) {
 const user=useAppSelector(state=>state.session.user);
 const insets=useSafeAreaInsets();
 const focused=useIsFocused();
 const [foreground,setForeground]=useState(AppState.currentState==='active');
 const [muted,setMuted]=useState(true);
 const [paused,setPaused]=useState(false);
 const [height,setHeight]=useState(0);
 const [items,setItems]=useState<Story[]>([]);
 const [active,setActive]=useState('');
 const [moreError,setMoreError]=useState('');
 const [actionError,setActionError]=useState('');
 const [loadingMore,setLoadingMore]=useState(false);
 const page=useRef(1);
 const moreLock=useRef(false);
 const generation=useRef(0);
 const list=useRef<FlatList<Story>>(null);
 const resource=useResource(useCallback(async()=>{
  const batch=await fetchStoryPage({tag:route.params?.tag,charityId:route.params?.charityId});
  if(route.params?.item){
   const selected=await fetchStory(route.params.item);
   batch.items=[selected,...batch.items.filter(item=>item.slug!==selected.slug)];
  }
  return batch;
 },[route.params?.item,route.params?.tag,route.params?.charityId]));
 useEffect(()=>{
  const subscription=AppState.addEventListener('change',state=>setForeground(state==='active'));
  return ()=>subscription.remove();
 },[]);
 useEffect(()=>{
  generation.current+=1;
  page.current=1;
  moreLock.current=false;
  setLoadingMore(false);
  setMoreError('');
  setItems(resource.data?.items || []);
  setActive(resource.data?.items[0]?.slug || '');
  setPaused(false);
  list.current?.scrollToOffset({offset:0,animated:false});
 },[resource.data]);
 useEffect(()=>()=>{generation.current+=1;},[]);
 const onVisible=useRef(({viewableItems}:{viewableItems:ViewToken<Story>[]})=>{
  const next=viewableItems.find(item=>item.isViewable)?.item;
  if(next){setActive(next.slug);setPaused(false);}
 }).current;
 const loadMore=async()=>{
  if(moreLock.current || resource.loading || page.current*12 >= (resource.data?.total || 0)) return;
  moreLock.current=true;setLoadingMore(true);setMoreError('');
  const request=generation.current;
  try{
   const batch=await fetchStoryPage({page:page.current+1,tag:route.params?.tag,charityId:route.params?.charityId});
   if(request!==generation.current)return;
   page.current+=1;
   setItems(current=>[...current,...batch.items.filter(item=>!current.some(old=>old.slug===item.slug))]);
  }catch(error){if(request===generation.current)setMoreError(errorMessage(error,'More stories could not load.'));}
  finally{if(request===generation.current){moreLock.current=false;setLoadingMore(false);}}
 };
 const create=()=>user?navigation.navigate('ReelComposer'):navigation.navigate('Login',{intent:'story'});
 if(resource.error || (!resource.loading && !items.length))return <Screen><Empty title={resource.error?'Stories could not load':'The next story could be yours'} body={resource.error || 'Share a moment from a cause you care about. Published stories will appear here.'} action={resource.error?'Try again':'Share your story'} onAction={resource.error?resource.reload:create}/></Screen>;
 return <View style={[s.screen,{paddingTop:insets.top,paddingBottom:insets.bottom}]}>
  <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Close stories" style={s.control} onPress={()=>navigation.canGoBack()?navigation.goBack():navigation.navigate('Home')}><Icon name="arrow-left" color="#FFFFFF" size={24}/></Pressable><Text style={s.heading}>Community stories</Text><Pressable accessibilityRole="button" accessibilityLabel="Share your story" style={s.control} onPress={create}><Icon name="plus" color="#FFFFFF" size={26}/></Pressable></View>
  {actionError ? <Notice text={actionError}/> : null}
  <View style={s.viewport} onLayout={event=>setHeight(event.nativeEvent.layout.height)}>
   {resource.loading && !items.length ? <ActivityIndicator color="#FFFFFF"/> : null}
   {height>0 ? <FlatList ref={list} data={items} keyExtractor={item=>item.slug} pagingEnabled
    showsVerticalScrollIndicator={false} initialNumToRender={2} windowSize={3}
    getItemLayout={(_,index)=>({length:height,offset:height*index,index})}
    onViewableItemsChanged={onVisible} viewabilityConfig={{itemVisiblePercentThreshold:60}}
    onEndReached={()=>{if(!moreError)loadMore();}} onEndReachedThreshold={0.5}
    ListFooterComponent={moreError?<View style={s.footer}><Text style={s.white}>{moreError}</Text><Button label="Retry more stories" onPress={loadMore}/></View>:loadingMore?<ActivityIndicator color="#FFFFFF"/>:null}
    renderItem={({item})=><View style={[s.slide,{height}]}>
     <Media story={item} active={active===item.slug && focused && foreground} muted={muted} paused={paused}/>
     <View style={s.controls}>
      {isVideoStory(item)?<><Pressable accessibilityRole="button" accessibilityLabel={paused?'Play story':'Pause story'} style={s.control} onPress={()=>setPaused(value=>!value)}><Icon name={paused?'play':'pause'} size={25} color="#FFFFFF"/></Pressable><Pressable accessibilityRole="button" accessibilityLabel={muted?'Unmute':'Mute'} style={s.control} onPress={()=>setMuted(value=>!value)}><Icon name={muted?'volume-off':'volume-high'} size={25} color="#FFFFFF"/></Pressable></>:null}
      <Pressable accessibilityRole="button" accessibilityLabel="Share story link" style={s.control} onPress={()=>{setActionError('');Share.share({message:storyUrl(item)}).catch(()=>setActionError('The share menu could not open. Please try again.'));}}><Icon name="share-variant-outline" size={25} color="#FFFFFF"/></Pressable>
     </View>
     <View style={s.caption}>
      <View style={s.authorRow}>{item.authorAvatar || item.charityProfileImage?<Image source={{uri:item.charityProfileImage || item.authorAvatar}} style={s.avatar}/>:null}<Text style={s.author}>{storyAuthor(item)}</Text></View>
      <Text numberOfLines={2} style={s.title}>{item.title}</Text><Text numberOfLines={3} style={s.description}>{item.caption}</Text>
      <View style={s.links}>
       {item.charityId?<Button label="Meet the charity" tone="ghost" onPress={()=>navigation.navigate('CharityDetail',{charityId:item.charityId!})}/>:null}
       {item.productSlug?<Button label="Shop this find" tone="ghost" onPress={()=>navigation.navigate('Product',{slug:item.productSlug!})}/>:null}
       {isExternalStory(item) || item.kind==='document'?<Button label={'Open '+(item.media?.source || 'document')} tone="ghost" onPress={()=>{
        const url=safeMediaUrl(item.media?.permalink || item.media?.url);
        if(!url){setActionError('This story does not have a valid link.');return;}
        Linking.openURL(url).catch(()=>setActionError('This link could not open.'));
       }}/>:null}
      </View><Text style={s.hint}>Swipe up for the next story</Text>
     </View>
    </View>}/>
   :null}
  </View>
 </View>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:'#140B1B'},viewport:{flex:1},header:{height:56,flexDirection:'row',alignItems:'center',paddingHorizontal:10,gap:8},heading:{flex:1,color:'#FFFFFF',fontSize:17,fontWeight:'700'},
 slide:{backgroundColor:'#140B1B'},media:{...StyleSheet.absoluteFillObject},mediaState:{...StyleSheet.absoluteFillObject,alignItems:'center',justifyContent:'center',gap:12},
 control:{width:48,height:48,borderRadius:24,backgroundColor:'#281932CC',alignItems:'center',justifyContent:'center'},
 controls:{position:'absolute',right:12,top:16,gap:10},caption:{position:'absolute',bottom:0,left:0,right:0,padding:20,gap:10,backgroundColor:'#140B1BEF'},
 authorRow:{flexDirection:'row',alignItems:'center',gap:8},avatar:{width:30,height:30,borderRadius:15},author:{color:'#EDDCF5',fontSize:13,fontWeight:'700'},
 title:{color:'#FFFFFF',fontSize:23,lineHeight:29,fontWeight:'700'},description:{color:'#EDDCF5',lineHeight:20,fontSize:14},
 links:{flexDirection:'row',flexWrap:'wrap',gap:8},hint:{color:'#C4B5CD',fontSize:11},white:{color:'#FFFFFF'},footer:{padding:20,gap:12},
});
