    float h=.00063*sin(22.*p.x+11.*p.y+time*2.6)+.00049*cos(26.*p.y-14.*p.x-time*3.8)+.00031*cos(37.*p.y+29.*p.x-time*3.2);
    h+=ripple(r,t)+ripple(r,t+2.14);
    float tuft=sin(11.*a+.56*sin(3.*a)+.32*sin(4.*a-.25)+.52);
    float chip=sin(7.*a+.25)+.35*sin(21.*a+.27);
    float w=.008+.026*(1.-exp(-t*24.))+.0008*sin(6.*a+5.*t)+.00057*sin(9.*a);
    float lip=.804+.137*tuft+.058*chip+.077*pow(sat(tuft+.21*chip),3.);
    float j=.00056*sin(17.*a)*smoothstep(.018,.052,t);
    float ring=bell((r-w-j)/(.00354+.042*t+.0032*sat((w-r)*600.)));
    float front=w+.009+.39*t;
    float wave=sin(394.*(r-front)+.11*sin(8.*a));
    h+=.00092*wave*bell((r-front)/(.014+.165*t))*exp(-t*10.)*smoothstep(.005,.03,t);
    h+=smoothstep(.0,.015,t)*(
             .0275*lip*ring*bell((t-.04-.008*cos(a*5.)-.003*tuft)/.029)
             -.019*bell(r/(w*.82))*bell((t-.034)/.038)
             +.044*bell(r/(.008+.021*t))*bell((t-.102)/.032)
             +.005*bell(r/.004)*bell((t-.129)/.028)
             +.008*bell(r/.019)*bell((t-.189)/.04));
    h+=smoothstep(.001,.032,t)*.00137*bell((r-.048-.14*t)/.0056)*bell((t-.05)/.053);
    return h;
}
