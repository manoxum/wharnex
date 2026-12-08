"""Exercise the real entrypoint with a fake Docker executable; never publish or deploy."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest


class PromoteBuildPolicyTest(unittest.TestCase):
    def test_caller_and_env_cannot_disable_tests_for_build_or_run(self):
        source = Path(__file__).resolve().parents[1]
        with tempfile.TemporaryDirectory(prefix='promote-build-policy-') as temporary:
            root = Path(temporary)
            (root / 'bin').mkdir()
            shutil.copy(source / 'promote', root / 'bin/promote')
            shutil.copytree(source / 'src', root / 'bin/src')
            (root / 'promote.yml').write_text('project: fixture\ncurrent_stage: main\n')
            (root / '.env.main').write_text('BUILD_WITH_TEST=false\nPROFILE=default\n')
            (root / 'docker-compose.yml').write_text('services:\n  app:\n    image: fixture\n')
            (root / 'VERSION').write_text('v1.0.0\n')
            executables = root / 'mock'
            executables.mkdir()
            docker = executables / 'docker'
            docker.write_text('''#!/bin/bash
set -eu
printf '%s|%s\\n' "${BUILD_WITH_TEST:-unset}" "$*" >> "$POLICY_LOG"
case " $* " in
  *" config "*) printf 'services:\\n  app:\\n    build:\\n      context: /nonexistent-fixture\\n' ;;
esac
''')
            docker.chmod(0o755)
            compiler = executables / 'tsc'
            compiler.write_text('#!/bin/sh\nexit 0\n')
            compiler.chmod(0o755)
            log = root / 'docker.log'
            environment = dict(os.environ, BUILD_WITH_TEST='false', POLICY_LOG=str(log),
                               PROMOTE_DOCKER_ENDPOINT_CONFIGURED='true',
                               PATH=str(executables) + os.pathsep + os.environ['PATH'])
            for arguments in [['build', 'app'], ['run', '--build', '-d', '--no-logs']]:
                with self.subTest(command=arguments):
                    log.write_text('')
                    result = subprocess.run(['bash', 'bin/promote', *arguments], cwd=root,
                                            env=environment, capture_output=True,
                                            text=True, timeout=30)
                    self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                    calls = log.read_text().splitlines()
                    self.assertTrue(calls, 'Docker mock was not called')
                    self.assertTrue(all(call.startswith('true|') for call in calls), calls)
                    operation = ' build ' if arguments[0] == 'build' else ' up '
                    self.assertTrue(any(operation in call + ' ' for call in calls), calls)


if __name__ == '__main__':
    unittest.main()
