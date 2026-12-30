"""TravelMate Uttarakhand recommendation engine.
Uses hash maps, binary search, merge sort, graph + Dijkstra, queue and stack.
"""
import bisect, heapq
from collections import deque
import pandas as pd

BUDGET_BANDS = {"Under ₹5,000": (0, 5000), "₹5,000–₹10,000": (5000, 10000), "₹10,000–₹15,000": (10000, 15000), "₹15,000–₹25,000": (15000, 25000), "₹25,000+": (25000, 1000000)}
WEIGHTS = {"category": 30, "budget": 30, "activities": 30, "season": 10}
ITINERARIES = [
 {"title":"Nainital Lake & Kumaon Escape","duration":"2 Days · 1 Night","budget_min":5500,"budget_max":9000,"route":"Nainital → Bhimtal → Sattal","stops":["Naini Lake boating","Naina Devi Temple","Snow View Point","Bhimtal Lake","Sattal forest walk"],"description":"A relaxed lake-town break with boating, viewpoints and quiet forest lakes.","photo_url":"https://commons.wikimedia.org/wiki/Special:FilePath/Beautiful%20Naini%20Lake%20India.jpg?width=1400"},
 {"title":"Ranikhet & Almora Heritage Trail","duration":"3 Days · 2 Nights","budget_min":7000,"budget_max":11000,"route":"Ranikhet → Majkhali → Almora → Jageshwar","stops":["Chaubatia Gardens","Jhula Devi Temple","Kasar Devi","Lala Bazaar","Jageshwar Dham temples"],"description":"Pine forests, Kumaoni food, heritage bazaars and ancient stone temples.","photo_url":"https://commons.wikimedia.org/wiki/Special:FilePath/Himalayas%20From%20Ranikhet.jpg?width=1400"},
 {"title":"Nainital – Ranikhet – Mukteshwar","duration":"4 Days · 3 Nights","budget_min":8000,"budget_max":11000,"route":"Nainital → Bhowali → Ranikhet → Mukteshwar","stops":["Naini Lake & Naina Devi Temple","Bhowali fruit market","Chaubatia Gardens, Ranikhet","Mukteshwar Temple & Himalayan viewpoint"],"description":"A scenic Kumaon circuit linking lake views, pine forests, orchards and Himalayan sunsets.","photo_url":"https://commons.wikimedia.org/wiki/Special:FilePath/Himalayan%20panoramic%20landscape%20as%20seen%20from%20Kausani%2C%20Uttarakhand%20in%20north%20India.jpg?width=1400"},
 {"title":"Auli Snow & Himalayan Views","duration":"3 Days · 2 Nights","budget_min":9500,"budget_max":15000,"route":"Joshimath → Auli → Gorson Bugyal","stops":["Joshimath Narsingh Temple","Auli ropeway / road","Nanda Devi viewpoints","Gorson Bugyal walk (seasonal)"],"description":"High mountain scenery, oak forests and winter skiing when conditions permit.","photo_url":"https://commons.wikimedia.org/wiki/Special:FilePath/Auli%20hill%20station.jpg?width=1400"},
 {"title":"Chopta, Tungnath & Chandrashila","duration":"3 Days · 2 Nights","budget_min":7500,"budget_max":12000,"route":"Ukhimath → Chopta → Tungnath","stops":["Ukhimath temple town","Chopta meadows","Tungnath trek","Chandrashila summit (weather permitting)"],"description":"A mountain trek itinerary; check trail, weather and temple access before departure.","photo_url":"https://commons.wikimedia.org/wiki/Special:FilePath/Chopta%20Chamoli%20Uttarakhand%20India.jpg?width=1400"},
 {"title":"Mussoorie, Landour & Dhanaulti","duration":"2 Days · 1 Night","budget_min":6000,"budget_max":10000,"route":"Mussoorie → Landour → Dhanaulti","stops":["Mall Road","Gun Hill","Landour bazaar walk","Company Garden","Dhanaulti Eco Park"],"description":"Colonial hill-town lanes, forest viewpoints and a peaceful deodar escape.","photo_url":"https://commons.wikimedia.org/wiki/Special:FilePath/A%20panoramic%20view%20of%20Mussoorie%2C%20Uttarakhand.jpg?width=1400"}
]

def merge_sort(items, key, reverse=False):
    if len(items)<=1:return list(items)
    mid=len(items)//2; left=merge_sort(items[:mid],key,reverse); right=merge_sort(items[mid:],key,reverse); out=[];i=j=0
    while i<len(left) and j<len(right):
        take=key(left[i])>=key(right[j]) if reverse else key(left[i])<=key(right[j])
        if take:out.append(left[i]);i+=1
        else:out.append(right[j]);j+=1
    return out+left[i:]+right[j:]

class Recommender:
 def __init__(self,destinations_csv,roads_csv):
    df=pd.read_csv(destinations_csv).drop_duplicates(subset='name').dropna(subset=['id','name','category'])
    self.places=[]
    for row in df.to_dict('records'):
      row['id']=int(row['id']);row['activities']=[a.strip() for a in str(row['activities']).split('|')];row['seasons']=[s.strip() for s in str(row['seasons']).split('|')]
      for k in ('budget_min','budget_max'):row[k]=int(row[k])
      row['cost_per_day']=int(row['cost_per_day']);row['rating']=float(row['rating']);row['altitude_m']=int(row['altitude_m']);self.places.append(row)
    self.by_id={p['id']:p for p in self.places};self.by_category={}
    for p in self.places:self.by_category.setdefault(p['category'],[]).append(p)
    self.activities={a for p in self.places for a in p['activities']}
    self.sorted_names=sorted((p['name'].lower(),p['id']) for p in self.places);self.name_keys=[n for n,_ in self.sorted_names]
    self.graph={p['id']:[] for p in self.places}
    for r in pd.read_csv(roads_csv).to_dict('records'):
      a,b,km=int(r['source']),int(r['target']),float(r['km'])
      if a in self.graph and b in self.graph:self.graph[a].append((b,km));self.graph[b].append((a,km))
    self.recent=deque(maxlen=8);self.undo_stack=[]
 def meta(self):
    return {'categories':sorted(self.by_category),'activities':sorted(self.activities),'seasons':['Spring','Summer','Monsoon','Autumn','Winter'],'budgets':list(BUDGET_BANDS),'places':[{'id':p['id'],'name':p['name']} for p in merge_sort(self.places,lambda p:p['name'])]}
 def search(self,q=''):
    q=q.strip().lower()
    if not q:return merge_sort(self.places,lambda p:p['rating'],True)
    i=bisect.bisect_left(self.name_keys,q);ids=[]
    while i<len(self.name_keys) and self.name_keys[i].startswith(q):ids.append(self.sorted_names[i][1]);i+=1
    for p in self.places:
      if p['id'] not in ids and q in f"{p['name']} {p['district']} {p['description']} {p['nearby']}".lower():ids.append(p['id'])
    return [self.by_id[x] for x in ids]
 def recommend(self,prefs):
    if not isinstance(prefs, dict):return [],'Preferences must be an object.'
    if any(not isinstance(prefs.get(k,''),str) for k in ('category','budget','season')):return [],'Invalid preference values.'
    category=prefs.get('category') or '';budget=prefs.get('budget') or '';season=prefs.get('season') or ''
    acts = prefs.get('activities', [])
    if not isinstance(acts, list) or any(not isinstance(a, str) or a not in self.activities for a in acts):
        return [], 'Please choose activities from the available options.'
    if budget and budget not in BUDGET_BANDS:
        return [], 'Please choose a valid trip budget.'
    if category and category not in self.by_category:return [],'Unknown destination type selected.'
    if season and season not in self.meta()['seasons']:return [],'Unknown season selected.'
    lo,hi=BUDGET_BANDS.get(budget,(0,10**9));scored=[]
    for p in self.places:
      earned=possible=0
      if category:possible+=WEIGHTS['category'];earned+=WEIGHTS['category']*(p['category']==category)
      if budget:
        possible+=WEIGHTS['budget']; overlap=max(0,min(hi,p['budget_max'])-max(lo,p['budget_min']));earned+=WEIGHTS['budget']*(1 if overlap else (0.25 if p['budget_min']<=hi+1500 and p['budget_max']>=lo-1500 else 0))
      if acts:possible+=WEIGHTS['activities'];earned+=WEIGHTS['activities']*len(set(acts)&set(p['activities']))/len(set(acts))
      if season:possible+=WEIGHTS['season'];earned+=WEIGHTS['season']*(season in p['seasons'])
      score=round(100*earned/possible) if possible else round(p['rating']*20)
      if score>0 and (not possible or score>=25):scored.append({**p,'score':score})
    ranked=merge_sort(scored,lambda p:(p['score'],p['rating']),True);self._remember(prefs,len(ranked));return ranked,None
 def _remember(self,prefs,count):
    if not any([prefs.get('category'),prefs.get('budget'),prefs.get('season'),prefs.get('activities')]):return
    if len(self.recent)==self.recent.maxlen:self.undo_stack.append(self.recent[0])
    self.recent.append({'prefs':prefs,'count':count})
 def history(self):return list(reversed(self.recent))
 def undo_history(self):
    if self.undo_stack:self.recent.appendleft(self.undo_stack.pop())
    return self.history()
 def shortest_route(self,src,dst):
    if src not in self.graph or dst not in self.graph:return None
    dist,prev,heap={src:0.0}, {},[(0.0,src)]
    while heap:
      d,u=heapq.heappop(heap)
      if d>dist.get(u,float('inf')):continue
      if u==dst:break
      for v,km in self.graph[u]:
        nd=d+km
        if nd<dist.get(v,float('inf')):dist[v],prev[v]=nd,u;heapq.heappush(heap,(nd,v))
    if dst not in dist:return None
    path=[dst];node=dst
    while node!=src:node=prev[node];path.append(node)
    path.reverse();return {'path':[{'id':i,'name':self.by_id[i]['name']} for i in path],'distance_km':round(dist[dst]),'approx_hours':round(dist[dst]/30,1)}
