#version 430
in vec4 A;
flat in float K;
#cut
void main(){if(cutout(A,K))discard;}
