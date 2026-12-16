// Selectively remove descriptive private names and protect long interpretive
// labels. Leave exports, object keys, import paths and every formula untouched.
const { transformSync, types: t } = require('@babel/core');
const { pack } = require('./pack');

function transform(filename, data, key) {
  const match = /(?:^|\/)src\/panchang\/(kundaliYoga|lagnaSweep|kundali)\.ts$/.exec(filename.replace(/\\/g, '/'));
  if (!match) return data;
  const strings = [];
  let table;
  const code = transformSync(data.toString('utf8'), {
    babelrc: false, configFile: false, comments: false, parserOpts: { plugins: ['typescript'] },
    plugins: [() => ({ visitor: {
      Program: {
        enter(p) {
          table = p.scope.generateUidIdentifier('v');
          let n = 0;
          for (const child of p.get('body')) {
            if (child.isFunctionDeclaration() && child.node.id) {
              p.scope.rename(child.node.id.name, p.scope.generateUid('f' + ++n));
            }
          }
        },
        exit(p) {
          if (!strings.length) return;
          const bytes = pack(key, match[1], Buffer.from(JSON.stringify(strings)));
          const expr = t.callExpression(t.memberExpression(t.identifier('JSON'), t.identifier('parse')), [
            t.callExpression(t.memberExpression(
              t.callExpression(t.memberExpression(t.callExpression(t.identifier('require'),
                [t.stringLiteral('expo-modules-core')]), t.identifier('requireNativeModule')),
              [t.stringLiteral('VedanshContentPacks')]), t.identifier('open')),
            [t.stringLiteral(match[1]), t.stringLiteral(bytes)]),
          ]);
          p.unshiftContainer('body', t.variableDeclaration('const', [t.variableDeclarator(table, expr)]));
        },
      },
      ObjectProperty(p) {
        // KundaliYoga is lazy. The other two modules are needed during startup.
        const { key: field, value } = p.node;
        if (match[1] === 'kundaliYoga' && t.isIdentifier(field) && /^(name|theme)(Hi|En)$/.test(field.name)
            && t.isStringLiteral(value)) {
          p.node.value = t.memberExpression(table, t.numericLiteral(strings.push(value.value) - 1), true);
        }
      },
    } })],
  }).code;
  return Buffer.from(code);
}
module.exports = { transform };
