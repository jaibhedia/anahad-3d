# Shrine guards wear winged masks, the King has an extra pair of horns and a crown.
for king in [False,True]:
    prefix='King' if king else 'Guard'
    place(prefix,3 if king else -3)
    violet=0x8d244c if king else 0x6036a2
    accent=0xe54441 if king else 0xb361e3
    armor=0x381532 if king else 0x2e1c59
    black=0x1a112b
    ivory=0xffefb8
    loft(violet,[(.276,.32,.22),(.55,.384,.294),(.749,.344,.222),(.907,.46,.273),(1.038,.27,.195)])
    band(armor,.522,.403,.307,.169)
    band(gold,.56,.406,.31,.036)
    jewel(sun,0,.538,-.315,.117,.115,.046)
    jewel(red,0,.538,-.344,.057,.067,.031)
    for s in [-1,1]:
        orb(armor,.201*s,.203,-.061,.172,.182,.212)
        strand(accent,[(.43*s,.924,-.133,.054),(.232*s,.779,-.23,.075),(0,.713,-.254,.026)])
    finish(prefix+'Armor')
    loft(violet,[(-.41,.133,.157,0,-.128),(-.286,.391,.311,0,-.058),(-.033,.492,.41),(.262,.485,.391),(.43,.31,.236),(.5,.091,.13)],20)
    orb(black,0,-.056,-.33,.422,.309,.156,16)
    for s in [-1,1]:
        strand(accent,[(s*.373,.032,.016,.169),(s*.577,.05,.04,.102),(s*.778,.214,.176,.002)])
        strand(armor,[(s*.29,.276,.016,.156),(s*.496,.373,0,.139),(s*.582,.535,-.027,.117),(s*.576,.698,-.065,.061)])
        strand(ivory,[(s*.582,.561,-.032,.114),(s*.566,.735,-.086,.084),(s*.451,.932,-.168,.005)])
        orb(0xff7711,.182*s,-.053,-.465,.145,.08,.037,10,s*.287)
        orb(0xffde42,.184*s,-.05,-.477,.125,.065,.035,10,s*.287)
        strand(violet,[(s*.03,.002,-.491,.039),(s*.239,.066,-.448,.077),(s*.5,.249,-.318,.011)])
        strand(ivory,[(s*.183,-.18,-.435,.049),(s*.185,-.243,-.449,.044),(s*.137,-.318,-.437,.005)])
        loop(sun,s*.549,-.115,0,.073,.023)
        if king:
            strand(armor,[(s*.41,.22,.044,.108),(s*.671,.345,.048,.097),(s*.815,.562,.095,.003)])
    band(gold if king else armor,.296,.496,.4,.108)
    jewel(gold,0,.272,-.421,.113,.151,.058)
    jewel(red,0,.272,-.47,.068,.092,.029)
    if king:
        band(sun,.375,.49,.41,.063)
        for i in range(7):
            a=i*2*pi/7
            jewel(gold,sin(a)*.37,.512,-cos(a)*.34,.213,.39 if i else .56,.166)
        jewel(ruby,0,.54,-.513,.103,.189,.058)
    finish(prefix+'Mask',0,1.318,0)
    for s in [-1,1]:
        orb(violet,0,-.178,0,.144,.271,.142)
        orb(armor,0,-.454,-.07,.166,.17,.186)
        band(gold,-.306,.151,.158,.066)
        orb(gold if king else armor,0,0,0,.221,.202,.192)
        orb(accent,0,-.035,-.15,.13,.102,.065)
        strand(ivory if king else accent,[(.053*s,.141,0,.112),(.168*s,.353,.06,.006)])
        finish(prefix+('Left' if s<0 else 'Right'),.464*s,.928,0)
