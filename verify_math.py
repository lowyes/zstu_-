"""Bounded parser for a small, exact, real polynomial sublanguage. Never eval student text."""
import re,ast
import sympy as sp
from services import Problem
from lesson import numbers
X=sp.Symbol('x',real=True)

def normal(s):
    s=s.lower().strip().replace('−','-').replace('－','-').replace('²','^2').replace('³','^3').replace('＝','=')
    s=s.replace('（','(').replace('）',')').replace('×','*').replace('÷','/').replace(r'\cdot','*').replace('$','').replace(r'\(','').replace(r'\)','')
    s=re.sub(r'\\frac\{(-?\d+)\}\{(\d+)\}',r'(\1/\2)',s)
    return re.sub(r'\s+','',s.replace('^{2}','^2').replace('^{3}','^3'))

def poly(part):
    if not part or len(part)>90 or not re.fullmatch(r'[0-9x()+*/^.-]+',part) or '**' in part or '//' in part or re.search(r'\d{9}',part):
        raise ValueError
    expr=re.sub(r'(?<=\d)(?=[x(])|(?<=[x)])(?=\()|(?<=\))(?=x)','*',part).replace('^','**')
    tree=ast.parse(expr,mode='eval')
    if sum(1 for _ in ast.walk(tree))>60:raise ValueError
    def visit(n):
        if isinstance(n,ast.Name) and n.id=='x':return sp.Poly(X,X,domain='QQ')
        if isinstance(n,ast.Constant) and type(n.value) in (int,float):
            return sp.Poly(sp.Rational(str(n.value)),X,domain='QQ')
        if isinstance(n,ast.UnaryOp) and isinstance(n.op,(ast.USub,ast.UAdd)):
            a=visit(n.operand)
            return -a if isinstance(n.op,ast.USub) else a
        if not isinstance(n,ast.BinOp):raise ValueError
        a=visit(n.left);b=visit(n.right)
        if isinstance(n.op,ast.Add):out=a+b
        elif isinstance(n.op,ast.Sub):out=a-b
        elif isinstance(n.op,ast.Mult):out=a*b
        elif isinstance(n.op,ast.Div) and b.degree()==0 and not b.is_zero:out=a.mul_ground(1/b.LC())
        elif isinstance(n.op,ast.Pow) and isinstance(n.right,ast.Constant) and type(n.right.value)==int and n.right.value in (2,3):out=a**n.right.value
        else:raise ValueError
        if out.degree()>3 or any(len(str(x))>28 for x in out.all_coeffs()):raise ValueError
        return out
    return visit(tree.body)

def college(s):
    # Accept only a complete problem in one of the supported notations.
    t=s.strip('。?？')
    m=re.fullmatch(r'(?:计算|求)?(?:定积分)?(?:\\int|∫)_\{?(-?\d{1,4})\}?\^\{?(-?\d{1,4})\}?(.+?)(?:\\,)?dx',t)
    if m:
        p=poly(m[3]).integrate()
        return '定积分',[str(p.eval(int(m[2]))-p.eval(int(m[1])))]
    m=re.fullmatch(r'(?:已知)?f\(x\)=([^，,]+)[，,]求f[′\x27]\((-?\d{1,4})\)(?:的值)?',t)
    if m:
        return '导数值',[str(poly(m[1]).diff().eval(int(m[2])))]
    m=re.fullmatch(r'(?:计算|求)?(?:行列式|det)\(\[(-?\d{1,5}),(-?\d{1,5});(-?\d{1,5}),(-?\d{1,5})\]\)',t.replace('；',';').replace('，',','))
    if m:
        a,b,c,d=map(int,m.groups())
        return '行列式',[str(a*d-b*c)]
    m=re.fullmatch(r'矩阵的(?:三个|全部)奇异值为(\d{1,5}(?:[、,，]\d{1,5}){1,10})。保留第一项做最佳秩一近似，求(frobenius|谱)范数误差(的平方)?',t)
    if m:
        vals=[int(v) for v in re.split('[、,，]',m[1])]
        if ('三个' in t and len(vals)!=3) or vals!=sorted(vals,reverse=True):raise ValueError
        sq=sum(v*v for v in vals[1:]) if m[2]=='frobenius' else vals[1]**2
        value=sp.Integer(sq) if m[3] else sp.sqrt(sq)
        if not value.is_Integer:raise ValueError
        return '低秩近似误差'+(m[3] or ''),[str(value)]
    return None

def solve(source):
    s=normal(source)
    exact=college(s)
    if exact:return exact
    s=re.sub(r'^([1１][.、](?!\d))?((请)?(解方程|求解方程|求解|计算|解|求))?[：:]?','',s)
    s=re.sub(r'(并写出关键步骤|的所有实数解|的实数解|的解|所有实数解|的值)?[。？?，,]*$','',s).rstrip('，,')
    if 'x' not in s:
        p=poly(s.rstrip('='))
        return '数值',[str(p.as_expr())]
    if s.count('=')!=1:raise ValueError
    a,b=s.split('=')
    p=poly(a)-poly(b)
    if p.degree() not in (1,2,3):raise ValueError
    roots=sp.polys.polytools.ground_roots(p)
    # Avoid treating incomplete rational roots as the whole set.
    if sum(roots.values())!=p.degree():raise ValueError
    return '实数解',sorted(map(str,roots))

def verify(source,final):
    try:kind,keys=solve(source)
    except (ValueError,TypeError,ArithmeticError,SyntaxError,sp.PolynomialError,OverflowError):return None
    note=f'SymPy 复算{kind}为 '+ '，'.join(keys)+'。'
    try:
        s=normal(final).replace('和',',').replace('及',',').strip('。')
        if kind!='实数解' and ('x' in s or '=' in s):raise ValueError
        if re.search('[a-wyz]',s):raise ValueError
        a=numbers(s);b=numbers(','.join(keys))
        return dict(ok=a==b,detail=note+('结论一致，未验证中间步骤。' if a==b else '提交的结论有漏解。' if kind=='实数解' and a<b else '与作答结论不一致。'))
    except (Problem,ValueError):
        return dict(ok=None,detail=note+'作答格式无法作精确比较。')
