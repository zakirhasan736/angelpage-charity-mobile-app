import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Empty, Loading, Notice, PoweredBy, ProductCard, Screen } from '../components/ui';
import { StoryShelf } from '../components/StoryShelf';
import { useResource } from '../hooks/useResource';
import { fetchCategories, fetchCharities, fetchEvents, fetchLatestProducts, fetchPosts, fetchProducts } from '../services/catalog';
import { fetchOverview } from '../services/commerce';
import { useAppSelector } from '../store';
import { colors, space } from '../theme';
import { SITE, topicImage } from '../lib/images';
import { money } from '../lib/money';
import type { RootStackParamList } from '../navigation/types';
const loadPromoted = () => fetchProducts({ promoted: true });
const loadCharities = () => fetchCharities(1);
function Section({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
 return <View style={s.section}><Text style={s.title}>{title}</Text>{subtitle ? <Text style={s.body}>{subtitle}</Text> : null}{children}</View>;
}
function Failure({ error, retry }: { error: string; retry: () => void }) {
 return error ? <View><Notice text={error} /><Button label="Try again" tone="ghost" onPress={retry} /></View> : null;
}
export function HomeScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Home'>) {
 const user = useAppSelector(state => state.session.user);
 const products = useResource(fetchLatestProducts);
 const promoted = useResource(loadPromoted);
 const categories = useResource(fetchCategories);
 const charities = useResource(loadCharities);
 const events = useResource(fetchEvents);
 const posts = useResource(fetchPosts);
 const overview = useResource(fetchOverview, Boolean(user));
 const seller = overview.data?.seller as { charityProfit?: number } | undefined;
 const firstName = (user?.firstName || user?.name || 'friend').split(' ')[0];
 const startSelling = () => user ? navigation.navigate('Sell') : navigation.navigate('Register', { intent: 'sell' });
 const refresh = () => { products.reload(); promoted.reload(); categories.reload(); charities.reload(); events.reload(); posts.reload(); overview.reload(); };
 return <Screen refreshing={products.loading && Boolean(products.data)} onRefresh={refresh}>
  <View style={s.pad}>
   <Pressable accessibilityRole="button" accessibilityLabel="Search products" style={s.search} onPress={() => navigation.navigate('Search')}>
    <Icon name="magnify" size={24} color={colors.primary} /><Text style={s.searchText}>Find something good</Text><Icon name="camera-outline" size={22} color={colors.primary} />
   </Pressable>
   {user ? <>
    <View style={s.welcome}><View style={s.flex}><Text style={s.eyebrow}>YOUR EVERYDAY GOOD</Text><Text style={s.greeting}>Hello, {firstName}.</Text><Text style={s.body}>A fresh find. A little kindness. Your next good thing.</Text></View>
     <Pressable accessibilityRole="button" accessibilityLabel="Notifications" style={s.round} onPress={() => navigation.navigate('Notifications')}><Icon name="bell-outline" size={23} color={colors.primary} /></Pressable>
    </View>
    <View style={s.quick}>
     {[{label:'Orders',icon:'package-variant-closed',go:()=>navigation.navigate('Account',{tab:'Bought'})},
       {label:'Saved',icon:'heart-outline',go:()=>navigation.navigate('Favorites')},
       {label:'Messages',icon:'message-outline',go:()=>navigation.navigate('Messages')},
       {label:'My listings',icon:'tag-outline',go:()=>navigation.navigate('Account',{tab:'Listings'})}].map(item=>
       <Pressable key={item.label} accessibilityRole="button" onPress={item.go} style={s.shortcut}><Icon name={item.icon} size={24} color={colors.primary} /><Text style={s.shortcutText}>{item.label}</Text></Pressable>)}
    </View>
   </> : <View style={s.hero}>
    <Image source={{uri:SITE.hero1}} style={s.heroPhoto} />
    <View style={s.heroCopy}><Text style={s.lightEyebrow}>PRE-LOVED. PURPOSE-FILLED.</Text><Text style={s.heroTitle}>Good finds.\nEven better causes.</Text><Text style={s.heroBody}>Shop things you love. Sell what you no longer need. Support a cause that matters.</Text>
     <Button label="Shop to support" onPress={()=>navigation.navigate('Shop')} />
     <Button label="Sell for good" tone="ghost" onPress={startSelling} />
    </View>
   </View>}
  </View>
  <StoryShelf />
  <Section title="Find your kind of good" subtitle="Explore the things you love.">
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.horizontal}>
    {(categories.data || []).map(category=><Pressable key={category.id} accessibilityRole="button" onPress={()=>navigation.navigate('Shop',{category:category.id,title:category.name})} style={s.category}>
     <Image source={{uri:topicImage(category.id)}} style={s.categoryImage}/><Text style={s.categoryText}>{category.name}</Text>
    </Pressable>)}
   </ScrollView>
  </Section>
  <Section title="Fresh finds" subtitle="Something new to you. Something good for someone else.">
   <Failure error={products.error} retry={products.reload}/>
   {products.loading && !products.data ? <Loading/> : <View style={s.grid}>{(products.data || []).slice(0,8).map(product=><ProductCard key={product._id || product.slug} product={product} style={s.product}/>)}</View>}
   {!products.loading && !products.error && !products.data?.length ? <Empty title="New finds are on their way" body="Have something to give a second life?" action="List an item" onAction={startSelling}/> : null}
   <Button label="Explore the shop" tone="ghost" onPress={()=>navigation.navigate('Shop')}/>
  </Section>
  {user && Number.isFinite(seller?.charityProfit) ? <View style={[s.impact,s.pad]}>
   <Text style={s.lightEyebrow}>YOUR SALES, THEIR NEXT CHAPTER</Text>
   <Text style={s.impactValue}>{money(seller?.charityProfit)}</Text><Text style={s.heroBody}>For charity through your sales · {String(overview.data?.period || 'current reporting period')}</Text>
   <Button label="View your impact" tone="ghost" onPress={()=>navigation.navigate('Account',{tab:'Overview'})}/>
  </View> : null}
  {promoted.data?.length ? <Section title="In the spotlight" subtitle="Promoted listings from the marketplace."><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.horizontal}>{promoted.data.slice(0,6).map(product=><ProductCard key={product._id || product.slug} product={product} style={s.featured}/>)}</ScrollView></Section> : null}
  <Section title="Meet the causes" subtitle="Find a charity you want to get behind.">
   <Failure error={charities.error} retry={charities.reload}/>
   {charities.loading && !charities.data ? <Loading/> : null}
   <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.horizontal}>
    {(charities.data?.charities || []).slice(0,8).map(charity=><Pressable key={charity._id} accessibilityRole="button" style={s.charity} onPress={()=>navigation.navigate('CharityDetail',{charityId:String(charity._id)})}>
     {charity.charityBannerImage || charity.profileImage ? <Image source={{uri:charity.charityBannerImage || charity.profileImage}} style={s.charityImage}/> : <View style={s.charityPlaceholder}><Icon name="hand-heart-outline" size={38} color={colors.primary}/></View>}
     <Text style={s.cardTitle}>{charity.charityName}</Text><Text style={s.cardLink}>Meet the charity →</Text>
    </Pressable>)}
   </ScrollView>
   <Button label="Browse charities" tone="ghost" onPress={()=>navigation.navigate('CharityList')}/>
  </Section>
  {!user ? <Section title="Small actions. Shared good.">
   {[['01','Find or list an item','Give something a second life.'],['02','Choose your cause','See the charity share on the listing.'],['03','Make a difference','Every completed sale has a purpose.']].map(([number,title,body])=><View key={number} style={s.step}><Text style={s.stepNumber}>{number}</Text><View style={s.flex}><Text style={s.cardTitle}>{title}</Text><Text style={s.body}>{body}</Text></View></View>)}
   <Button label="How Angelpage works" tone="ghost" onPress={()=>navigation.navigate('HowItWorks')}/>
  </Section> : null}
  <Section title="Be part of something">
   <Failure error={events.error} retry={events.reload}/>
   {(events.data || []).slice(0,3).map(event=><Pressable key={String(event._id || event.slug)} accessibilityRole="button" style={s.editorial} onPress={()=>navigation.navigate('EventDetail',{slug:String(event.slug)})}><Text style={s.eyebrow}>COMMUNITY EVENT</Text><Text style={s.cardTitle}>{String(event.title || 'Event')}</Text><Text numberOfLines={2} style={s.body}>{String(event.summary || event.description || '')}</Text><Text style={s.cardLink}>Find out more →</Text></Pressable>)}
   <Button label="Explore events" tone="ghost" onPress={()=>navigation.navigate('Events')}/>
  </Section>
  {posts.data?.length ? <Section title="The good journal">{posts.data.slice(0,3).map(post=><Pressable key={String(post.slug)} accessibilityRole="button" style={s.editorial} onPress={()=>navigation.navigate('BlogPost',{slug:String(post.slug)})}><Text style={s.cardTitle}>{String(post.title || 'Community update')}</Text><Text numberOfLines={2} style={s.body}>{String(post.excerpt || post.summary || '')}</Text><Text style={s.cardLink}>Read the story →</Text></Pressable>)}</Section> : null}
  <PoweredBy/>
 </Screen>;
}
const s=StyleSheet.create({
 flex:{flex:1},pad:{paddingHorizontal:space.screen},section:{marginTop:28,paddingHorizontal:space.screen,gap:12},
 title:{fontSize:25,lineHeight:31,fontWeight:'700',color:colors.ink,letterSpacing:-0.7},body:{color:colors.body,fontSize:14,lineHeight:21},
 search:{flexDirection:'row',alignItems:'center',gap:10,padding:14,borderRadius:18,backgroundColor:colors.white,borderWidth:1,borderColor:colors.line,marginTop:12},
 searchText:{flex:1,color:colors.muted,fontSize:15},welcome:{flexDirection:'row',gap:16,alignItems:'center',paddingVertical:24},
 eyebrow:{fontSize:10,fontWeight:'800',letterSpacing:1.5,color:colors.primary},greeting:{fontSize:30,lineHeight:38,color:colors.ink,fontWeight:'700',marginVertical:6},
 round:{width:48,height:48,borderRadius:24,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center'},
 quick:{flexDirection:'row',gap:8},shortcut:{flex:1,alignItems:'center',justifyContent:'center',gap:10,paddingVertical:16,borderRadius:18,backgroundColor:colors.white,borderWidth:1,borderColor:colors.line},
 shortcutText:{fontSize:11,fontWeight:'600',color:colors.ink},hero:{marginTop:16,borderRadius:26,overflow:'hidden',backgroundColor:colors.primaryDark},
 heroPhoto:{height:140,width:'100%'},heroCopy:{padding:22,gap:12},lightEyebrow:{color:'#E3BFF5',fontSize:10,fontWeight:'800',letterSpacing:1.5},
 heroTitle:{fontSize:32,lineHeight:36,fontWeight:'700',letterSpacing:-0.7,color:colors.white},heroBody:{fontSize:14,lineHeight:21,color:'#F0E4F6'},
 horizontal:{gap:12},category:{width:86,gap:8,alignItems:'center'},categoryImage:{width:78,height:78,borderRadius:25,backgroundColor:colors.primarySoft},
 categoryText:{color:colors.ink,fontSize:12,fontWeight:'600',textAlign:'center'},grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between'},product:{width:'48%'},featured:{width:180},
 impact:{marginHorizontal:space.screen,marginTop:24,paddingVertical:24,borderRadius:24,backgroundColor:colors.primaryDark,gap:10},impactValue:{fontSize:36,fontWeight:'700',color:colors.white},
 charity:{width:220,backgroundColor:colors.white,borderWidth:1,borderColor:colors.line,borderRadius:20,overflow:'hidden',paddingBottom:14},
 charityImage:{height:114,width:'100%'},charityPlaceholder:{height:114,backgroundColor:colors.primarySoft,alignItems:'center',justifyContent:'center'},
 cardTitle:{color:colors.ink,fontSize:17,fontWeight:'700',lineHeight:23,margin:12},cardLink:{color:colors.primary,fontSize:13,fontWeight:'700',marginHorizontal:12},
 step:{flexDirection:'row',alignItems:'center',gap:12,padding:12,borderRadius:18,backgroundColor:colors.white},
 stepNumber:{color:colors.primary,fontSize:24,fontWeight:'700'},editorial:{padding:16,gap:8,borderRadius:20,backgroundColor:colors.white,borderWidth:1,borderColor:colors.line},
});
